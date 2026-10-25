import { createHash } from 'node:crypto';

/** Refund only snapshot line items; elapsed hours use the booked UTC check-in instant. */
export function calculateRefund(booking, actor, instant) {
  const price = booking.priceSnapshot;
  const paid = Boolean(booking.payment?.paidAt);
  const hours = (new Date(booking.bookedTerms.scheduledCheckInAt) - instant) / 3600000;
  const threshold = { flexible: 24, moderate: 120, strict: 336 }[booking.policySnapshot];
  const full = actor !== 'guest' || hours >= threshold;
  const fraction = full ? 1 : booking.policySnapshot === 'strict' && hours < 168 ? 0 : 0.5;
  const accommodation = paid ? Math.round(price.discounted * fraction) : 0;
  const cleaningFee = paid ? price.cleaningFee : 0;
  const guestServiceFee = paid && full ? price.guestServiceFee : 0;
  const taxable = price.discounted + price.cleaningFee + price.guestServiceFee;
  const taxes = taxable
    ? Math.round((price.taxes * (accommodation + cleaningFee + guestServiceFee)) / taxable)
    : 0;
  const amount = accommodation + cleaningFee + guestServiceFee + taxes;
  const retainedRevenue = price.discounted + price.cleaningFee - accommodation - cleaningFee;
  const retainedHostFee = Math.round((retainedRevenue * price.fees.hostBps) / 10000);
  const hostAdjustment = paid ? retainedRevenue - retainedHostFee - price.hostPayout : 0;
  const result = {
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
