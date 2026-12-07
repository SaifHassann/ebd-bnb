import { calculatePrice, DEFAULT_FEES, addDays } from '@ebd/shared';
import { expect, it } from 'vitest';
import {
  generateSyntheticMlBookings,
  ML_BOOKING_DATASET_KEY,
  ML_BOOKING_RECORD_COUNT,
} from '../../seed/mlBookingDataset.js';

it('generates 2,000 deterministic, multi-feature bookings with non-trivial cancellation labels', () => {
  const records = generateSyntheticMlBookings();
  const repeated = generateSyntheticMlBookings();
  const cancellationCount = records.filter((record) => record.isCancelled).length;

  expect(records).toHaveLength(ML_BOOKING_RECORD_COUNT);
  expect(records).toEqual(repeated);
  expect(new Set(records.map((record) => record.bookingId)).size).toBe(ML_BOOKING_RECORD_COUNT);
  expect(new Set(records.map((record) => record.guestProfileId)).size).toBe(500);
  expect(new Set(records.map((record) => record.listingProfileId)).size).toBe(53);
  expect(records.every((record) => record.datasetKey === ML_BOOKING_DATASET_KEY)).toBe(true);
  expect(cancellationCount).toBeGreaterThan(200);
  expect(cancellationCount).toBeLessThan(800);
  expect(
    records.every((record) => record.isCancelled === record.status.startsWith('cancelled_')),
  ).toBe(true);
  expect(
    records.every((record) => record.adults >= 1 && record.guestCount <= record.listingCapacity),
  ).toBe(true);
});

it('keeps date intervals, booking lead time, and integer-cent prices internally consistent', () => {
  const records = generateSyntheticMlBookings();
  for (const record of records.slice(0, 150)) {
    expect(record.checkOut).toBe(addDays(record.checkIn, record.nights));
    expect(record.leadTimeDays).toBe(
      Math.round(
        (Date.parse(record.checkIn + 'T00:00:00.000Z') -
          Date.parse(record.bookingCreatedAt.slice(0, 10) + 'T00:00:00.000Z')) /
          86400000,
      ),
    );
    expect(Number.isSafeInteger(record.totalPriceCents)).toBe(true);
    const quote = calculatePrice({
      checkIn: record.checkIn,
      checkOut: record.checkOut,
      asOfDate: record.bookingCreatedAt.slice(0, 10),
      pricing: {
        pricePerNight: record.pricePerNightCents,
        weekendPrice: record.weekendPriceCents,
        cleaningFee: record.cleaningFeeCents,
        weeklyDiscountBps: record.weeklyDiscountBps,
        monthlyDiscountBps: record.monthlyDiscountBps,
        earlyBirdDays: record.earlyBirdDays,
        earlyBirdDiscountBps: record.earlyBirdDiscountBps,
        lastMinuteDays: record.lastMinuteDays,
        lastMinuteDiscountBps: record.lastMinuteDiscountBps,
      },
      fees: DEFAULT_FEES,
    });
    expect(quote.total).toBe(record.totalPriceCents);
  }
});

it('rejects invalid record counts and seeds', () => {
  expect(() => generateSyntheticMlBookings({ count: 0 })).toThrow(RangeError);
  expect(() => generateSyntheticMlBookings({ seed: 1.5 })).toThrow(RangeError);
});
