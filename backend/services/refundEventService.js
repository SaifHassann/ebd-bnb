import { objectIdSchema } from '@ebd/shared';
import { Booking } from '../models/Booking.js';
import { ProcessedWebhookEvent } from '../models/ProcessedWebhookEvent.js';
import { bookingTransaction, persistBookingEvent } from './bookingEventService.js';
import { recordLedgerEntry } from './ledgerService.js';
import { refundedAmount } from '../utils/reporting.js';
import { AppError } from '../utils/AppError.js';
export async function processRefundEvent(event, context) {
  if (
    !objectIdSchema.safeParse(event.bookingId).success ||
    !event.eventId ||
    !['pending', 'succeeded', 'failed', 'canceled'].includes(event.status)
  )
    throw new AppError(400, 'REFUND_MISMATCH', 'Invalid refund event');
  return bookingTransaction(async (session) => {
    if (await ProcessedWebhookEvent.exists({ eventId: event.eventId }).session(session))
      return { value: { received: true } };
    const booking = await Booking.findById(event.bookingId).session(session);
    const refund = booking?.refunds.find((r) => r.externalId === event.externalId);
    if (
      !refund ||
      booking.payment.provider !== context.payments.name ||
      refund.amount !== event.amount ||
      booking.priceSnapshot.currency.toLowerCase() !== event.currency?.toLowerCase()
    )
      throw new AppError(400, 'REFUND_MISMATCH', 'Refund does not match the stored payment');
    // Final outcomes are monotonic; delayed pending events cannot undo a settled refund.
    const events = [];
    if (refund.status === 'pending' && event.status !== 'pending') {
      refund.status = event.status;
      if (['failed', 'canceled'].includes(event.status) && refund.hostAdjustment)
        await recordLedgerEntry(
          booking,
          'adjustment',
          -refund.hostAdjustment,
          `${refund.key}:refund-failed`,
          session,
        );
      booking.revision++;
      const total = refundedAmount(booking);
      booking.payment.status =
        total === booking.priceSnapshot.total
          ? 'refunded'
          : total
            ? 'partially_refunded'
            : 'succeeded';
      await booking.save({ session });
      events.push(await persistBookingEvent(booking, session, { type: 'booking_updated' }));
    }
    await ProcessedWebhookEvent.create(
      [{ eventId: event.eventId, provider: context.payments.name }],
      { session },
    );
    return { value: { received: true }, events };
  }, context);
}
