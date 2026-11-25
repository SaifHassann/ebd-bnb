import { recordAudit } from './auditService.js';
import { dateInTimezone } from '@ebd/shared';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { calculateRefund } from '../utils/refunds.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
import { requireParticipant, bookingDto } from './bookingReadService.js';
import { reconcileBooking } from './bookingLifecycleService.js';
import { bookingTransaction } from './bookingEventService.js';
import { transitionBooking } from './bookingTransitionService.js';
import { releaseNights } from './reservationService.js';
import { recordLedgerEntry } from './ledgerService.js';

function actorFor(booking, user, options = {}) {
  if (options.admin && user.roles.includes('admin')) return 'admin';
  if (String(booking.hostId) === String(user._id)) return 'host';
  if (String(booking.guestId) === String(user._id)) return 'guest';
  throw new AppError(403, 'FORBIDDEN', 'Only a participant can cancel this reservation');
}
function previewFor(booking, user, options) {
  const actor = actorFor(booking, user, options);
  if (
    booking.status !== 'confirmed' &&
    !(booking.status === 'pending_payment' && actor === 'guest')
  )
    throw new AppError(409, 'ILLEGAL_TRANSITION', 'This reservation cannot be cancelled');
  if (actor === 'guest' && booking.bookedTerms.scheduledCheckInAt <= now())
    throw new AppError(409, 'CHECK_IN_PASSED', 'Check-in has started. Contact support for help');
  return calculateRefund(booking, actor, now());
}
export async function cancellationPreview(id, user, context, options) {
  await requireParticipant(id, user);
  return previewFor(await reconcileBooking(id, context), user, options);
}
export async function cancelBooking(id, input, user, context, options) {
  await requireParticipant(id, user);
  await reconcileBooking(id, context);
  const result = await bookingTransaction(async (session) => {
    const booking = await Booking.findById(id).session(session).lean();
    const preview = previewFor(booking, user, options);
    if (preview.version !== input.version) {
      const error = new AppError(
        409,
        'REFUND_PREVIEW_CHANGED',
        'The refund changed. Review the updated amount and confirm again',
      );
      error.preview = preview;
      throw error;
    }
    // Lock the current revision before the provider call; retry keys survive transaction retries.
    const locked = await Booking.findOneAndUpdate(
      { _id: id, status: booking.status, revision: booking.revision },
      { $inc: { revision: 1 } },
      { session, returnDocument: 'after' },
    ).lean();
    if (!locked)
      throw new AppError(409, 'ILLEGAL_TRANSITION', 'Reservation changed; refresh and try again');
    const fields = {
      cancellation: { by: user._id, at: now(), reason: input.reason, refundAmount: preview.amount },
    };
    if (preview.amount > 0) {
      const refund = await context.payments.refund(
        booking,
        preview.amount,
        `booking:${id}:cancellation:${preview.version}`,
      );
      if (!['succeeded', 'pending'].includes(refund.status))
        throw new AppError(
          500,
          'REFUND_FAILED',
          'The refund failed. Your reservation is unchanged; please retry',
        );
      fields['payment.status'] =
        preview.amount + preview.alreadyRefunded === booking.priceSnapshot.total
          ? 'refunded'
          : 'partially_refunded';
      await Booking.updateOne(
        { _id: id },
        {
          $push: {
            refunds: {
              ...refund,
              reason: input.reason,
              at: now(),
              hostAdjustment: preview.hostAdjustment,
              key: 'cancellation',
            },
          },
        },
        { session },
      );
    }
    const transitioned = await transitionBooking(locked, `cancelled_by_${preview.actor}`, session, {
      by: user._id,
      reason: input.reason,
      fields,
    });
    // OQ-48: an interrupted stay must not erase nights already occupied from insights/history.
    await releaseNights(id, session, undefined, {
      fromDate: dateInTimezone(now(), booking.bookedTerms.timezone),
    });
    if (preview.paid)
      await recordLedgerEntry(
        booking,
        'adjustment',
        preview.hostAdjustment,
        'cancellation',
        session,
      );
    if (preview.actor === 'host')
      await User.updateOne(
        { _id: user._id },
        { $inc: { 'hostStats.cancellationCount': 1 } },
        { session },
      );
    if (preview.actor === 'admin')
      await recordAudit(
        user._id,
        'booking.cancellation',
        'booking',
        id,
        input.reason,
        { status: booking.status, refunded: preview.alreadyRefunded },
        {
          status: transitioned.booking.status,
          refundAmount: preview.amount,
          hostAdjustment: preview.hostAdjustment,
        },
        session,
      );
    return { value: transitioned.booking, events: [transitioned.event] };
  }, context);
  return bookingDto(result, user);
}
