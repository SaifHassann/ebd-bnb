import { processRefundEvent } from './refundEventService.js';
import { Booking } from '../models/Booking.js';
import { ReservedNight } from '../models/ReservedNight.js';
import { ProcessedWebhookEvent, SimulatedPaymentReceipt } from '../models/ProcessedWebhookEvent.js';
import { requireParticipant, bookingDto } from './bookingReadService.js';
import {
  checkInOpen,
  acquisitionListing,
  lockActiveGuest,
  requestIdentity,
} from './bookingService.js';
import { reconcileBooking, reconcileBookings } from './bookingLifecycleService.js';
import { bookingTransaction, persistBookingEvent } from './bookingEventService.js';
import { transitionBooking } from './bookingTransitionService.js';
import { reserveNights, confirmNights, releaseNights } from './reservationService.js';
import { recordLedgerEntry } from './ledgerService.js';
import { inventoryFor, quoteFor } from './availabilityService.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
import { objectIdSchema } from '@ebd/shared';

function ownPayment(booking, user) {
  if (String(booking.guestId) !== String(user._id))
    throw new AppError(403, 'FORBIDDEN', 'Only the booking guest may pay');
}
function paymentDto(booking) {
  return {
    bookingId: booking._id,
    provider: booking.payment.provider,
    paymentId: booking.payment.externalId,
    clientSecret: booking.payment.clientSecret,
    status: booking.payment.status,
    amount: booking.priceSnapshot.total,
    currency: booking.priceSnapshot.currency,
    holdExpiresAt: booking.holdExpiresAt,
  };
}
export async function initiatePayment(id, key, user, context) {
  ownPayment(await requireParticipant(id, user), user);
  await reconcileBooking(id, context);
  return bookingTransaction(async (session) => {
    const booking = await Booking.findById(id)
      .select('+payment.clientSecret')
      .session(session)
      .lean();
    const hash = requestIdentity({
      bookingId: String(id),
      amount: booking.priceSnapshot.total,
      currency: booking.priceSnapshot.currency,
    });
    if (booking.payment?.idempotencyKey) {
      if (booking.payment.idempotencyKey !== key || booking.payment.requestHash !== hash)
        throw new AppError(
          409,
          'IDEMPOTENCY_CONFLICT',
          'Payment has already been started with another key',
        );
      return { value: paymentDto(booking) };
    }
    if (booking.status !== 'pending_payment')
      throw new AppError(409, 'ILLEGAL_TRANSITION', 'This booking is not awaiting payment');
    checkInOpen(booking);
    // Write before contacting the provider; all retries use the same provider idempotency key.
    const locked = await Booking.findOneAndUpdate(
      { _id: id, status: booking.status, revision: booking.revision },
      { $inc: { revision: 1 } },
      { session, returnDocument: 'after' },
    );
    if (!locked)
      throw new AppError(409, 'ILLEGAL_TRANSITION', 'Booking changed; refresh and try again');
    const payment = await context.payments.createPayment(booking, `booking:${id}:payment:${key}`);
    const updated = await Booking.findByIdAndUpdate(
      id,
      {
        $set: {
          payment: {
            ...payment,
            provider: context.payments.name,
            status: 'pending',
            idempotencyKey: key,
            requestHash: hash,
          },
        },
      },
      { session, returnDocument: 'after' },
    )
      .select('+payment.clientSecret')
      .lean();
    return { value: paymentDto(updated) };
  }, context);
}
function verifyEvent(event, booking, provider) {
  if (
    !booking ||
    event.bookingId !== String(booking._id) ||
    event.externalId !== booking.payment?.externalId ||
    booking.payment.provider !== provider ||
    event.amount !== booking.priceSnapshot.total ||
    typeof event.currency !== 'string' ||
    event.currency.toUpperCase() !== booking.priceSnapshot.currency
  )
    throw new AppError(
      400,
      'PAYMENT_MISMATCH',
      'Payment identity, amount or currency does not match the booking',
    );
}
async function recoverLate(booking, session) {
  if (
    booking.status !== 'expired' ||
    !booking.statusHistory.some((h) => h.reason === 'HOLD_EXPIRED') ||
    booking.bookedTerms.scheduledCheckInAt <= now()
  )
    return false;
  try {
    await lockActiveGuest(booking.guestId, session);
    const listing = await acquisitionListing(booking.listingId, session);
    const inventory = (
      await inventoryFor([listing], booking.checkIn, booking.checkOut, session)
    ).get(String(listing._id));
    quoteFor(listing, { ...booking, ...booking.guests }, inventory, booking.priceSnapshot.fees);
    await reserveNights({ ...booking, bookingId: booking._id, kind: 'booking' }, session);
    return true;
  } catch (error) {
    if (
      error instanceof AppError &&
      [
        'GUEST_UNAVAILABLE',
        'LISTING_UNAVAILABLE',
        'HOST_UNAVAILABLE',
        'DATES_UNAVAILABLE',
        'MIN_NIGHTS',
        'MAX_NIGHTS',
        'CAPACITY_EXCEEDED',
        'PETS_NOT_ALLOWED',
        'ADVANCE_NOTICE',
        'OUTSIDE_BOOKING_WINDOW',
      ].includes(error.code)
    )
      return false;
    throw error;
  }
}
export async function processPaymentEvent(event, context) {
  if (
    !objectIdSchema.safeParse(event.bookingId).success ||
    typeof event.eventId !== 'string' ||
    !event.eventId ||
    !['succeeded', 'failed'].includes(event.type)
  )
    throw new AppError(400, 'PAYMENT_MISMATCH', 'Invalid payment event');
  const initial = await Booking.findById(event.bookingId).lean();
  verifyEvent(event, initial, context.payments.name);
  await reconcileBookings({ listingId: initial.listingId }, context, true);
  return bookingTransaction(async (session) => {
    if (await ProcessedWebhookEvent.exists({ eventId: event.eventId }).session(session))
      return { value: { received: true } };
    let booking = await Booking.findById(event.bookingId).session(session).lean();
    verifyEvent(event, booking, context.payments.name);
    // Serialize different provider events and cancellation against this same payment record.
    booking = await Booking.findOneAndUpdate(
      { _id: booking._id, revision: booking.revision },
      { $inc: { revision: 1 } },
      { session, returnDocument: 'after' },
    ).lean();
    if (!booking) throw new AppError(409, 'PAYMENT_CHANGED', 'Payment changed; retry this event');
    const events = [];
    if (!booking.payment.paidAt) {
      if (event.type === 'failed') {
        // A retrieved Stripe intent and its delayed webhook describe the same failed state.
        if (context.payments.name !== 'stripe' || booking.payment.status !== 'failed') {
          await Booking.updateOne(
            { _id: booking._id },
            { $set: { 'payment.status': 'failed' } },
            { session },
          );
          events.push(await persistBookingEvent(booking, session, { type: 'payment_failed' }));
        }
      } else {
        const recovered = await recoverLate(booking, session);
        const held =
          booking.status === 'pending_payment' &&
          booking.holdExpiresAt > now() &&
          booking.bookedTerms.scheduledCheckInAt > now() &&
          (await ReservedNight.countDocuments({ bookingId: booking._id, kind: 'hold' }).session(
            session,
          )) === booking.nights;
        const fields = {
          'payment.status': 'succeeded',
          'payment.paidAt': now(),
          'payment.method': event.method,
        };
        if (held || recovered) {
          if (held) await confirmNights(booking._id, session);
          const result = await transitionBooking(booking, 'confirmed', session, {
            fields,
            verifiedLatePayment: true,
            reacquired: recovered,
          });
          booking = result.booking;
          await recordLedgerEntry(
            booking,
            'earning',
            booking.priceSnapshot.hostPayout,
            'earning',
            session,
          );
          events.push(result.event);
        } else {
          const refund = await context.payments.refund(
            booking,
            booking.priceSnapshot.total,
            `booking:${booking._id}:late-refund:${booking.payment.externalId}`,
          );
          if (!['succeeded', 'pending'].includes(refund.status))
            throw new AppError(
              500,
              'REFUND_FAILED',
              'The provider could not issue the automatic refund',
            );
          const reason = 'LATE_PAYMENT_REFUNDED';
          await Booking.updateOne(
            { _id: booking._id },
            {
              $set: { ...fields, 'payment.status': 'refunded' },
              $push: { refunds: { ...refund, reason, at: now() } },
            },
            { session },
          );
          if (booking.status === 'pending_payment') {
            await releaseNights(booking._id, session);
            const result = await transitionBooking(booking, 'expired', session, { reason });
            booking = result.booking;
            events.push(result.event);
          } else {
            await Booking.updateOne(
              { _id: booking._id },
              { $push: { statusHistory: { status: booking.status, at: now(), reason } } },
              { session },
            );
            events.push(await persistBookingEvent(booking, session));
          }
        }
      }
    }
    // The marker is the last transactional effect, so interrupted processing remains retryable.
    await ProcessedWebhookEvent.create(
      [{ eventId: event.eventId, provider: context.payments.name }],
      { session },
    );
    return { value: { received: true }, events };
  }, context);
}
export async function confirmSimulated(paymentId, input, user, context) {
  const booking = await Booking.findOne({ 'payment.externalId': paymentId }).lean();
  if (!booking) throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Payment not found');
  ownPayment(booking, user);
  if (booking.payment.provider !== 'simulated' || context.payments.name !== 'simulated')
    throw new AppError(409, 'PAYMENT_PROVIDER_MISMATCH', 'Use the configured payment provider');
  const event = await context.payments.confirm(booking, input);
  await SimulatedPaymentReceipt.updateOne(
    { eventId: event.eventId },
    {
      $setOnInsert: {
        eventId: event.eventId,
        bookingId: booking._id,
        externalId: event.externalId,
        amount: event.amount,
        currency: event.currency,
        type: event.type,
        method: event.method,
      },
    },
    { upsert: true },
  );
  await processPaymentEvent(event, context);
  if (event.code)
    throw new AppError(
      402,
      event.code,
      event.code === 'INSUFFICIENT_FUNDS'
        ? 'Insufficient funds on this test card'
        : 'This test payment was declined',
    );
  return bookingDto(await Booking.findById(booking._id).lean(), user);
}
export async function paymentWebhook(body, signature, context) {
  const event = await context.payments.handleWebhook(body, signature);
  if (!event) return { received: true };
  return event.type === 'refund'
    ? processRefundEvent(event, context)
    : processPaymentEvent(event, context);
}
