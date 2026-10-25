import { describe, it, expect } from 'vitest';
import { calculatePrice, zonedDateTimeToUtc } from '@ebd/shared';
import { calculateRefund } from '../../src/utils/refunds.js';
const fees = { guestBps: 1200, hostBps: 300, taxBps: 1400 };
const price = {
  ...calculatePrice({
    checkIn: '2028-01-01',
    checkOut: '2028-01-09',
    pricing: { pricePerNight: 12345, cleaningFee: 2345, weeklyDiscountBps: 1500 },
    fees,
  }),
  fees,
  currency: 'USD',
};
for (const [timezone, date] of [
  ['Europe/Berlin', '2028-03-27'],
  ['Europe/Berlin', '2028-10-30'],
  ['Africa/Cairo', '2028-04-29'],
  ['Africa/Cairo', '2028-10-28'],
]) {
  describe(`${timezone} ${date} DST refund boundaries`, () => {
    const checkIn = zonedDateTimeToUtc(date, '15:00', timezone);
    for (const [policy, thresholds] of [
      ['flexible', [24]],
      ['moderate', [120]],
      ['strict', [168, 336]],
    ]) {
      for (const threshold of thresholds)
        for (const minute of [-1, 0, 1])
          it(`${policy} ${threshold} hours ${minute >= 0 ? '+' : ''}${minute} minute`, () => {
            const hours = threshold + minute / 60;
            const booking = {
              _id: 'booking',
              status: 'confirmed',
              policySnapshot: policy,
              priceSnapshot: price,
              payment: { paidAt: new Date() },
              bookedTerms: { scheduledCheckInAt: checkIn },
            };
            const refund = calculateRefund(
              booking,
              'guest',
              new Date(checkIn.getTime() - hours * 3600000),
            );
            const full = hours >= { flexible: 24, moderate: 120, strict: 336 }[policy];
            const accommodation = full
              ? price.discounted
              : policy === 'strict' && hours < 168
                ? 0
                : Math.round(price.discounted / 2);
            expect(refund.accommodation).toBe(accommodation);
            expect(refund.cleaningFee).toBe(price.cleaningFee);
            expect(refund.guestServiceFee).toBe(full ? price.guestServiceFee : 0);
            expect(refund.taxes).toBe(
              Math.round(
                (price.taxes *
                  (accommodation + price.cleaningFee + (full ? price.guestServiceFee : 0))) /
                  (price.discounted + price.cleaningFee + price.guestServiceFee),
              ),
            );
            const retained = price.discounted - accommodation;
            expect(refund.hostAdjustment).toBe(
              retained - Math.round((retained * fees.hostBps) / 10000) - price.hostPayout,
            );
            if (full) expect(refund.amount).toBe(price.total);
          });
    }
  });
}
it('host/admin refund all, unpaid refund zero, and versions change only when material terms change', () => {
  const booking = {
    _id: 'b',
    status: 'confirmed',
    policySnapshot: 'strict',
    priceSnapshot: price,
    payment: { paidAt: new Date() },
    bookedTerms: { scheduledCheckInAt: new Date('2028-06-01T12:00:00Z') },
  };
  for (const actor of ['host', 'admin'])
    expect(calculateRefund(booking, actor, new Date('2028-06-02')).amount).toBe(price.total);
  const unpaid = calculateRefund({ ...booking, payment: {} }, 'guest', new Date('2028-05-01'));
  expect(unpaid.amount).toBe(0);
  expect(unpaid.hostAdjustment).toBe(0);
  const version = calculateRefund(booking, 'guest', new Date('2028-05-01')).version;
  expect(calculateRefund(booking, 'guest', new Date('2028-05-02')).version).toBe(version);
  expect(calculateRefund(booking, 'guest', new Date('2028-05-30')).version).not.toBe(version);
});
