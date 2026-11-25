import { priceHistogram } from '../../utils/priceHistogram.js';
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

it('chooses one discount at inclusive calendar-day boundaries and rounds once after overrides', () => {
  const pricing = {
    pricePerNight: 1001,
    earlyBirdDays: 30,
    earlyBirdDiscountBps: 1500,
    lastMinuteDays: 3,
    lastMinuteDiscountBps: 2200,
    weeklyDiscountBps: 1000,
  };
  const quote = (lead, nights = 1, overrides = {}) =>
    calculatePrice({
      checkIn: '2028-07-01',
      checkOut: addDays('2028-07-01', nights),
      asOfDate: addDays('2028-07-01', -lead),
      pricing,
      overrides,
      fees: zeroFees,
    });
  expect(quote(30, 7).promotion).toMatchObject({
    kind: 'early_bird',
    amount: 1051,
    bps: 1500,
    thresholdDays: 30,
    leadDays: 30,
  });
  expect(quote(29, 7)).toMatchObject({ lengthDiscount: 701, total: 6306 });
  expect(quote(4).promotion).toBeUndefined();
  expect(quote(3, 1, { '2028-07-01': 1005 })).toMatchObject({
    promotion: { kind: 'last_minute', amount: 221 },
    total: 784,
    lengthDiscount: 0,
  });
  expect(quote(0).promotion.kind).toBe('last_minute');
  expect(quote(-1).promotion).toBeUndefined();
  pricing.weeklyDiscountBps = 1500;
  expect(quote(30, 7).promotion).toBeUndefined();
});

it('keeps empty and uniform price distributions meaningful and includes the largest cent in its final bin', () => {
  expect(priceHistogram([])).toEqual([]);
  expect(priceHistogram([0, 0])).toEqual([{ min: 0, max: 0, count: 2 }]);
  const bins = priceHistogram([1, 1, 3, 10]);
  expect(bins).toEqual([
    { min: 1, max: 2, count: 2 },
    { min: 3, max: 4, count: 1 },
    { min: 5, max: 6, count: 0 },
    { min: 7, max: 8, count: 0 },
    { min: 9, max: 10, count: 1 },
  ]);
});

it('preserves the contracted monthly rule when a weekly percentage is higher, then compares eligible timing promotions', () => {
  const stay = {
    checkIn: '2028-07-01',
    checkOut: '2028-07-29',
    asOfDate: '2028-06-01',
    fees: zeroFees,
  };
  const pricing = { pricePerNight: 1000, weeklyDiscountBps: 2000, monthlyDiscountBps: 500 };
  expect(calculatePrice({ ...stay, pricing })).toMatchObject({
    accommodation: 28000,
    lengthDiscount: 1400,
  });
  expect(
    calculatePrice({ ...stay, pricing: { ...pricing, earlyBirdDiscountBps: 600 } }),
  ).toMatchObject({ lengthDiscount: 0, promotion: { kind: 'early_bird', amount: 1680 } });
});
