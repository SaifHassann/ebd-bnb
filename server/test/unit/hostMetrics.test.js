import { it, expect } from 'vitest';
import { superhostMetrics, occupancy } from '../../src/utils/hostMetrics.js';
import { csv, refundedAmount } from '../../src/utils/reporting.js';
const instant = new Date('2028-06-01T12:00:00Z'),
  day = 86400000;
const at = (days) => new Date(instant.getTime() - days * day);
const booking = (overrides = {}) => ({
  type: 'request',
  status: 'completed',
  hostId: 'host',
  createdAt: at(10),
  bookedTerms: { scheduledCheckOutAt: at(2) },
  statusHistory: [
    { status: 'pending_payment', by: 'host', at: at(9) },
    { status: 'confirmed', at: at(9) },
  ],
  ...overrides,
});
const feedback = (overrides = {}) => ({
  direction: 'guest_to_listing',
  ratings: { overall: 4.8 },
  publishedAt: at(1),
  ...overrides,
});
it('Superhost thresholds use published reviews and elapsed-year cohorts, with inclusive boundary instants', () => {
  const stays = Array.from({ length: 100 }, () => booking()),
    reviews = Array.from({ length: 5 }, () => feedback());
  expect(superhostMetrics(stays, reviews, instant)).toMatchObject({
    superhost: true,
    completedStays: 100,
    averageRating: 4.8,
    responseRate: 1,
    cancellationRate: 0,
  });
  expect(superhostMetrics(stays.slice(0, 9), reviews, instant).superhost).toBe(false);
  expect(superhostMetrics(stays, reviews.slice(0, 4), instant).superhost).toBe(false);
  expect(
    superhostMetrics(stays, [...reviews.slice(0, 4), feedback({ hiddenAt: at(0) })], instant)
      .reviewCount,
  ).toBe(4);
  expect(
    superhostMetrics(
      stays,
      [...reviews.slice(0, 4), feedback({ publishedAt: new Date(instant.getTime() + 1) })],
      instant,
    ).reviewCount,
  ).toBe(4);
  const edge = booking({
    createdAt: at(365),
    bookedTerms: { scheduledCheckOutAt: at(365) },
    statusHistory: [{ status: 'confirmed', at: at(365) }],
  });
  expect(superhostMetrics([edge], [], instant)).toMatchObject({
    completedStays: 1,
    confirmedReservations: 1,
  });
  edge.bookedTerms.scheduledCheckOutAt = new Date(at(365).getTime() - 1);
  expect(superhostMetrics([edge], [], instant).completedStays).toBe(0);
  stays[0] = booking({ status: 'cancelled_by_host', cancellation: { at: at(0) } });
  expect(superhostMetrics(stays, reviews, instant)).toMatchObject({
    superhost: false,
    cancellationRate: 0.01,
  });
});
it('response deadlines allow exactly 24h, exclude open/withdrawn requests, and count expired unanswered requests', () => {
  const timely = booking(),
    late = booking({
      statusHistory: [{ status: 'declined', by: 'host', at: new Date(at(9).getTime() + 1) }],
    });
  const open = booking({
    status: 'requested',
    createdAt: new Date(instant.getTime() - 3600000),
    statusHistory: [],
  });
  const expired = booking({ status: 'expired', statusHistory: [] });
  const withdrawn = booking({ status: 'withdrawn', statusHistory: [] });
  expect(superhostMetrics([timely, late, open, expired, withdrawn], [], instant)).toMatchObject({
    eligibleRequests: 3,
    answeredRequests: 1,
    responseRate: 1 / 3,
  });
  expect(superhostMetrics([], [], instant)).toMatchObject({
    responseRate: null,
    cancellationRate: null,
    averageRating: null,
    superhost: false,
  });
  const requests = [...Array.from({ length: 9 }, () => timely), expired];
  expect(
    superhostMetrics(
      requests,
      Array.from({ length: 5 }, () => feedback()),
      instant,
    ).responseRate,
  ).toBe(0.9);
});
it('occupancy has no data for zero bookable nights and excludes blocks', () => {
  expect(occupancy(6, 30, 10)).toEqual({
    bookedNights: 6,
    blockedNights: 10,
    bookableNights: 20,
    occupancy: 0.3,
  });
  expect(occupancy(0, 30, 30).occupancy).toBe(null);
  expect(occupancy(0, 0, 0).occupancy).toBe(null);
});
it('refund totals exclude failed outcomes and CSV escapes quotes, commas and formulas', () => {
  expect(
    refundedAmount({
      refunds: [
        { amount: 10, status: 'pending' },
        { amount: 20, status: 'succeeded' },
        { amount: 50, status: 'failed' },
      ],
    }),
  ).toBe(30);
  expect(
    csv([{ key: 'text', label: 'Title' }], [{ text: '=SUM(1,2)' }, { text: 'A "quoted" stay' }]),
  ).toBe('"Title"\r\n"\'=SUM(1,2)"\r\n"A ""quoted"" stay"\r\n');
});
