import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { bookingDto, getBooking } from './bookingReadService.js';
import { pageOf, findAdminUser } from './adminReadService.js';
import { reconcileBookings } from './bookingLifecycleService.js';
import { recordLedgerEntry } from './ledgerService.js';
import { bookingTransaction, persistBookingEvent } from './bookingEventService.js';
import { recordAudit } from './auditService.js';
import { refundedAmount } from '../utils/reporting.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
const trusted = mongoose.trusted;
export async function adminBookings(query, actor, context) {
  await reconcileBookings({}, context);
  const filter = query.status ? { status: query.status } : {};
  if (query.q) {
    const regex = trusted({
      $regex: query.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
      $options: 'i',
    });
    const people = await User.find({
      $or: [{ firstName: regex }, { lastName: regex }, { email: regex }],
    })
      .select('_id')
      .lean();
    filter.$or = [
      { code: regex },
      { guestId: trusted({ $in: people.map((p) => p._id) }) },
      { hostId: trusted({ $in: people.map((p) => p._id) }) },
    ];
  }
  const result = await pageOf(Booking, filter, query);
  const people = await User.find({
    _id: trusted({ $in: result.data.flatMap((b) => [b.guestId, b.hostId]) }),
  })
    .select('firstName lastName')
    .lean();
  const person = (id) => people.find((p) => String(p._id) === String(id));
  return {
    ...result,
    data: result.data.map((b) => ({
      ...bookingDto(b, actor),
      guest: person(b.guestId),
      host: person(b.hostId),
    })),
  };
}
export async function adminBooking(id, actor, context) {
  const booking = await getBooking(id, actor, context);
  const raw = await Booking.findById(id).select('revision').lean();
  return {
    ...booking,
    revision: raw.revision,
    refunded: refundedAmount(booking),
    remainingPaid: booking.payment?.paidAt
      ? booking.priceSnapshot.total - refundedAmount(booking)
      : 0,
  };
}
export async function adminUserPayments(id, query, actor, context) {
  await findAdminUser(id);
  const filter = {
    $or: [{ guestId: id }, { hostId: id }],
    'payment.paidAt': trusted({ $exists: true }),
  };
  await reconcileBookings(filter, context);
  const result = await pageOf(Booking, filter, query);
  return {
    ...result,
    data: result.data.map((b) => ({
      ...bookingDto(b, actor),
      refunded: refundedAmount(b),
      net: b.priceSnapshot.total - refundedAmount(b),
    })),
  };
}
export async function goodwillRefund(id, input, actor, context) {
  return bookingTransaction(async (session) => {
    const booking = await Booking.findById(id).session(session).lean();
    if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
    if (!booking.payment?.paidAt)
      throw new AppError(409, 'PAYMENT_REQUIRED', 'No payment is available to refund');
    if (booking.revision !== input.expectedRevision)
      throw new AppError(
        409,
        'REFUND_CHANGED',
        'The payment changed. Refresh before issuing another refund',
      );
    const before = refundedAmount(booking),
      remaining = booking.priceSnapshot.total - before;
    if (input.amount > remaining)
      throw new AppError(
        409,
        'REFUND_EXCEEDS_REMAINING',
        'The refund exceeds the remaining payment',
      );
    const locked = await Booking.findOneAndUpdate(
      { _id: id, revision: input.expectedRevision },
      { $inc: { revision: 1 } },
      { session, returnDocument: 'after' },
    ).lean();
    if (!locked)
      throw new AppError(
        409,
        'REFUND_CHANGED',
        'The payment changed. Refresh before issuing another refund',
      );
    const key = `booking:${id}:goodwill:${input.expectedRevision}`;
    const refund = await context.payments.refund(booking, input.amount, key);
    if (
      !['succeeded', 'pending', 'failed', 'canceled'].includes(refund.status) ||
      refund.amount !== input.amount
    )
      throw new AppError(
        500,
        'REFUND_FAILED',
        'The provider returned an invalid refund result. Please retry',
      );
    const accepted = ['succeeded', 'pending'].includes(refund.status);
    const entries = await LedgerEntry.find({ bookingId: id }).session(session).lean();
    const hostBalance = entries.reduce((s, e) => s + e.amount, 0);
    // Goodwill is proportional to the remaining host revenue; a final refund closes it exactly.
    const hostAdjustment = accepted
      ? -Math.min(hostBalance, Math.round((hostBalance * input.amount) / remaining))
      : 0;
    const record = { ...refund, at: now(), reason: input.reason, hostAdjustment, key };
    await Booking.updateOne(
      { _id: id },
      {
        $push: { refunds: record },
        ...(accepted
          ? {
              $set: {
                'payment.status':
                  before + input.amount === booking.priceSnapshot.total
                    ? 'refunded'
                    : 'partially_refunded',
              },
            }
          : {}),
      },
      { session },
    );
    if (accepted && hostAdjustment)
      await recordLedgerEntry(booking, 'adjustment', hostAdjustment, key, session);
    await recordAudit(
      actor._id,
      'booking.goodwill-refund',
      'booking',
      id,
      input.reason,
      { refunded: before, hostBalance },
      {
        amount: input.amount,
        status: refund.status,
        refunded: before + (accepted ? input.amount : 0),
        hostAdjustment,
      },
      session,
    );
    const updated = await Booking.findById(id).session(session).lean();
    const event = await persistBookingEvent(updated, session, { type: 'booking_updated' });
    return {
      value: {
        bookingId: id,
        amount: input.amount,
        status: refund.status,
        refunded: refundedAmount(updated),
        remainingPaid: updated.priceSnapshot.total - refundedAmount(updated),
        revision: updated.revision,
      },
      events: [event],
    };
  }, context);
}
