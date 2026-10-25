import { createHash } from 'node:crypto';
import { AppError } from '../../utils/AppError.js';
export function createSimulatedProvider() {
  return {
    name: 'simulated',
    async createPayment(booking) {
      return { externalId: `sim_${booking._id}` };
    },
    async confirm(booking, { cardNumber }) {
      const number = cardNumber.replaceAll(' ', '');
      if (!['4242424242424242', '4000000000000002', '4000000000009995'].includes(number))
        throw new AppError(400, 'TEST_CARD_REQUIRED', 'Use a test card');
      const code =
        number === '4000000000000002'
          ? 'PAYMENT_DECLINED'
          : number === '4000000000009995'
            ? 'INSUFFICIENT_FUNDS'
            : undefined;
      return {
        eventId: `${booking.payment.externalId}:${code ?? 'succeeded'}`,
        type: code ? 'failed' : 'succeeded',
        code,
        bookingId: String(booking._id),
        externalId: booking.payment.externalId,
        amount: booking.priceSnapshot.total,
        currency: booking.priceSnapshot.currency,
        method: 'Simulated test card',
      };
    },
    async refund(_booking, amount, key) {
      return {
        externalId: `sim_refund_${createHash('sha256').update(key).digest('hex').slice(0, 24)}`,
        amount,
        status: 'succeeded',
      };
    },
    handleWebhook() {
      throw new AppError(404, 'WEBHOOK_UNAVAILABLE', 'Stripe is not configured');
    },
  };
}
