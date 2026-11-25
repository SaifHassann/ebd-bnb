import mongoose from 'mongoose';
import { createSimulatedProvider } from '../providers/payments/simulated.js';
import { Booking } from '../models/Booking.js';
import { ProcessedWebhookEvent, SimulatedPaymentReceipt } from '../models/ProcessedWebhookEvent.js';
import { processPaymentEvent } from './paymentService.js';
import { processRefundEvent } from './refundEventService.js';
import { recordAudit } from './auditService.js';
import { AppError } from '../utils/AppError.js';

async function reconcile(booking, context) {
  if (!booking.payment?.externalId) return 0;
  if (booking.payment.provider !== context.payments.name) {
    if (booking.payment.provider !== 'simulated')
      throw new AppError(
        409,
        'PAYMENT_PROVIDER_UNAVAILABLE',
        'Configure the original payment provider to reconcile this booking',
      );
    context = { ...context, payments: createSimulatedProvider() };
  }
  let events;
  if (context.payments.name === 'simulated') {
    const receipt = await SimulatedPaymentReceipt.findOne({ bookingId: booking._id })
      .sort({ type: -1, createdAt: -1 })
      .lean();
    events =
      receipt && !booking.payment.paidAt
        ? [{ ...receipt, bookingId: String(receipt.bookingId) }]
        : [];
  } else events = await context.payments.settledEvents(booking);
  let outcomes = 0;
  for (const event of events) {
    if (event.bookingId !== String(booking._id))
      throw new AppError(400, 'PAYMENT_MISMATCH', 'Provider record belongs to another reservation');
    if (await ProcessedWebhookEvent.exists({ eventId: event.eventId })) continue;
    if (event.type === 'refund') await processRefundEvent(event, context);
    else await processPaymentEvent(event, context);
    outcomes++;
  }
  return outcomes;
}
export async function reconcilePayments(context) {
  const result = { checked: 0, outcomes: 0, failed: 0 };
  const cursor = Booking.find({
    'payment.provider': mongoose.trusted({
      $in: [...new Set(['simulated', context.payments.name])],
    }),
    $or: [
      { 'payment.status': mongoose.trusted({ $in: ['pending', 'failed'] }) },
      { 'refunds.status': 'pending' },
    ],
  })
    .lean()
    .cursor();
  for await (const booking of cursor) {
    result.checked++;
    try {
      result.outcomes += await reconcile(booking, context);
    } catch {
      result.failed++;
      context.logger?.warn(
        { bookingId: booking._id, code: 'PAYMENT_RECONCILIATION_FAILED' },
        'Payment reconciliation will retry',
      );
    }
  }
  return result;
}
export async function reconcileAdminBooking(id, reason, user, context) {
  const booking = await Booking.findById(id).lean();
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  const outcomes = await reconcile(booking, context);
  const after = await Booking.findById(id).select('status payment.status').lean();
  await recordAudit(
    user._id,
    'booking.payment.reconcile',
    'booking',
    id,
    reason,
    { status: booking.payment?.status },
    { status: after.payment?.status, outcomes },
  );
  return {
    message: 'Payment reconciliation complete',
    status: after.payment?.status || 'unpaid',
    outcomes,
  };
}
