import { refundedAmount, countedRefunds } from './reporting.js';
import { createHash } from 'node:crypto';

/** Refund only snapshot line items; elapsed hours use the booked UTC check-in instant. */
export function calculateRefund(booking, actor, instant) {
  const price = booking.priceSnapshot;
  const paid = Boolean(booking.payment?.paidAt);
  const hours = (new Date(booking.bookedTerms.scheduledCheckInAt) - instant) / 3600000;
  const threshold = { flexible: 24, moderate: 120, strict: 336 }[booking.policySnapshot];
  const full = actor !== 'guest' || hours >= threshold;
  const fraction = full ? 1 : booking.policySnapshot === 'strict' && hours < 168 ? 0 : 0.5;
  let accommodation = paid ? Math.round(price.discounted * fraction) : 0;
  let cleaningFee = paid ? price.cleaningFee : 0;
  let guestServiceFee = paid && full ? price.guestServiceFee : 0;
  const taxable = price.discounted + price.cleaningFee + price.guestServiceFee;
  let taxes = taxable
    ? Math.round((price.taxes * (accommodation + cleaningFee + guestServiceFee)) / taxable)
    : 0;
  let amount = accommodation + cleaningFee + guestServiceFee + taxes;
  const retainedRevenue = price.discounted + price.cleaningFee - accommodation - cleaningFee;
  const retainedHostFee = Math.round((retainedRevenue * price.fees.hostBps) / 10000);
  let hostAdjustment = paid ? retainedRevenue - retainedHostFee - price.hostPayout : 0;
  const alreadyRefunded = refundedAmount(booking);
  const hostRefunded = -countedRefunds(booking).reduce(
    (sum, refund) => sum + (refund.hostAdjustment ?? 0),
    0,
  );
  let prior = alreadyRefunded;
  const remainingLine = (value) => {
    const used = Math.min(prior, value);
    prior -= used;
    return value - used;
  };
  accommodation = remainingLine(accommodation);
  cleaningFee = remainingLine(cleaningFee);
  guestServiceFee = remainingLine(guestServiceFee);
  taxes = remainingLine(taxes);
  amount = accommodation + cleaningFee + guestServiceFee + taxes;
  hostAdjustment = Math.min(0, hostAdjustment + hostRefunded);
  const result = {
    alreadyRefunded,
    policy: booking.policySnapshot,
    currency: price.currency,
    accommodation,
    cleaningFee,
    guestServiceFee,
    taxes,
    amount,
    hostAdjustment,
    paid,
    actor,
  };
  const version = createHash('sha256')
    .update(JSON.stringify({ id: String(booking._id), status: booking.status, ...result }))
    .digest('hex');
  return { ...result, version };
}
