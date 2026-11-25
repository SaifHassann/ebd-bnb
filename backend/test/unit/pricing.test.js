import { describe, expect, it } from 'vitest';
import { calculatePrice, addDays } from '@ebd/shared';

const zeroFees = { guestBps: 0, hostBps: 0, taxBps: 0 };
describe('shared integer-cent pricing', () => {
  it.each([
    ['weekday', '2026-10-19', '2026-10-20', {}, [1000]],
    ['Friday and Saturday', '2026-10-23', '2026-10-26', {}, [1500, 1500, 1000]],
    ['override wins', '2026-10-23', '2026-10-25', { '2026-10-23': 2200 }, [2200, 1500]],
    ['zero override wins', '2026-10-23', '2026-10-24', { '2026-10-23': 0 }, [0]],
  ])('%s', (_name, checkIn, checkOut, overrides, expected) => {
    const result = calculatePrice({
      checkIn,
      checkOut,
      pricing: { pricePerNight: 1000, weekendPrice: 1500 },
      overrides,
      fees: zeroFees,
    });
    expect(result.perNight.map(({ price }) => price)).toEqual(expected);
    expect(result.accommodation).toBe(expected.reduce((a, b) => a + b));
    expect(result.total).toBe(result.accommodation);
    expect(result.hostPayout).toBe(result.total);
  });
  it.each([
    [6, 0],
    [7, 700],
    [27, 2700],
    [28, 5600],
    [29, 5800],
  ])('discount threshold: %i nights', (nights, discount) => {
    const quote = calculatePrice({
      checkIn: '2026-01-01',
      checkOut: addDays('2026-01-01', nights),
      pricing: { pricePerNight: 1000, weeklyDiscountBps: 1000, monthlyDiscountBps: 2000 },
      fees: zeroFees,
    });
    expect(quote.lengthDiscount).toBe(discount);
    expect(quote.total).toBe(nights * 1000 - discount);
  });
  it('falls back to the weekly discount when monthly discount is zero', () => {
    expect(
      calculatePrice({
        checkIn: '2026-01-01',
        checkOut: '2026-01-29',
        pricing: { pricePerNight: 1000, weeklyDiscountBps: 1000 },
      }).lengthDiscount,
    ).toBe(2800);
  });
  it('rounds once per fee line, with taxes including guest fees and host fees excluding them', () => {
    const quote = calculatePrice({
      checkIn: '2026-01-01',
      checkOut: '2026-01-02',
      pricing: { pricePerNight: 1001, cleaningFee: 104 },
      fees: { guestBps: 1200, hostBps: 300, taxBps: 750 },
    });
    expect(quote).toMatchObject({
      accommodation: 1001,
      lengthDiscount: 0,
      discounted: 1001,
      cleaningFee: 104,
      guestServiceFee: 133,
      taxes: 93,
      total: 1331,
      hostServiceFee: 33,
      hostPayout: 1072,
    });
    expect(
      Object.entries(quote)
        .filter(([key]) => key !== 'perNight')
        .every(([, value]) => Number.isInteger(value)),
    ).toBe(true);
  });
  it('rounds the aggregate length discount, not individual nightly discounts', () => {
    expect(
      calculatePrice({
        checkIn: '2026-01-01',
        checkOut: '2026-01-08',
        pricing: { pricePerNight: 1001, weeklyDiscountBps: 1500 },
        fees: zeroFees,
      }),
    ).toMatchObject({ accommodation: 7007, lengthDiscount: 1051, total: 5956 });
  });
  it.each([-1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])(
    'rejects invalid money %s',
    (pricePerNight) => {
      expect(() =>
        calculatePrice({
          checkIn: '2026-01-01',
          checkOut: '2026-01-02',
          pricing: { pricePerNight },
        }),
      ).toThrow(RangeError);
    },
  );
  it('rejects invalid basis points and never mutates inputs', () => {
    const pricing = Object.freeze({ pricePerNight: 1000 });
    expect(calculatePrice({ checkIn: '2026-01-01', checkOut: '2026-01-02', pricing }).total).toBe(
      1120,
    );
    expect(() =>
      calculatePrice({
        checkIn: '2026-01-01',
        checkOut: '2026-01-02',
        pricing,
        fees: { ...zeroFees, taxBps: 10001 },
      }),
    ).toThrow();
  });
});
