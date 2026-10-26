import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { addDays, dateInTimezone, nightRange } from '@ebd/shared';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { User } from '../../src/models/User.js';
import { Listing } from '../../src/models/Listing.js';
import { Booking } from '../../src/models/Booking.js';
import { LedgerEntry } from '../../src/models/LedgerEntry.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { ListingStatsDaily } from '../../src/models/ListingView.js';
import { Review } from '../../src/models/Review.js';
import { Report } from '../../src/models/Report.js';
import { AuditLog } from '../../src/models/AuditLog.js';
import { createSession } from '../../src/services/sessionService.js';
import { now } from '../../src/utils/clock.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close,
  cookies = {};
const get = (path, who = 'host') =>
  request(app)
    .get('/api' + path)
    .set('Cookie', cookies[who] ?? '');
const sum = (rows, key) => rows.reduce((s, r) => s + r[key], 0),
  sid = (x) => String(x);
beforeAll(async () => {
  close = await connectDatabase(env, logger);
  for (const [who, id] of [
    ['host', 2],
    ['admin', 3],
    ['guest', 1],
  ])
    cookies[who] = `ebd_at=${(await createSession(fixtureId(id), {}, env)).accessToken}`;
});
afterAll(async () => {
  await close?.();
});
it('seed fills Today with real actionable stays, conversations, review tasks, a computed Superhost and resolved audit history', async () => {
  const data = (await get('/hosting/today').expect(200)).body;
  for (const key of [
    'requests',
    'checkInsToday',
    'checkInsTomorrow',
    'checkoutsToday',
    'checkoutsTomorrow',
    'current',
    'upcoming',
    'unanswered',
    'pendingReviews',
    'recentReviews',
  ])
    expect(data[key].total, key).toBeGreaterThan(0);
  expect(data.superhost.superhost).toBe(true);
  const records = await Booking.find({ hostId: fixtureId(2) }).lean();
  const since = new Date(now().getTime() - 365 * 86400000);
  const within = (d) => d && d >= since && d <= now();
  const completed = records.filter(
    (b) => b.status === 'completed' && within(b.bookedTerms.scheduledCheckOutAt),
  );
  const confirmed = records.filter((b) =>
    b.statusHistory.some((h) => h.status === 'confirmed' && within(h.at)),
  );
  const cancelled = confirmed.filter(
    (b) => b.status === 'cancelled_by_host' && within(b.cancellation?.at),
  );
  const feedback = (
    await Review.find({ subjectUserId: fixtureId(2), direction: 'guest_to_listing' }).lean()
  ).filter((r) => !r.hiddenAt && within(r.publishedAt));
  const eligible = records.filter(
    (b) =>
      b.type === 'request' &&
      within(b.createdAt) &&
      b.status !== 'withdrawn' &&
      (b.statusHistory.some(
        (h) => ['pending_payment', 'declined'].includes(h.status) && sid(h.by) === sid(b.hostId),
      ) ||
        b.createdAt.getTime() + 86400000 <= now().getTime()),
  );
  const answered = eligible.filter((b) =>
    b.statusHistory.some(
      (h) =>
        ['pending_payment', 'declined'].includes(h.status) &&
        sid(h.by) === sid(b.hostId) &&
        h.at.getTime() <= b.createdAt.getTime() + 86400000,
    ),
  );
  expect(data.superhost).toMatchObject({
    completedStays: completed.length,
    confirmedReservations: confirmed.length,
    cancellationCount: cancelled.length,
    cancellationRate: cancelled.length / confirmed.length,
    reviewCount: feedback.length,
    averageRating: feedback.reduce((s, r) => s + r.ratings.overall, 0) / feedback.length,
    eligibleRequests: eligible.length,
    answeredRequests: answered.length,
    responseRate: answered.length / eligible.length,
  });
  expect(
    (await get('/admin/listing-reviews', 'admin').expect(200)).body.data.map((l) => l._id),
  ).toContain(fixtureId(1045));
  for (const [key, field, offset] of [
    ['checkInsToday', 'checkIn', 0],
    ['checkInsTomorrow', 'checkIn', 1],
    ['checkoutsToday', 'checkOut', 0],
    ['checkoutsTomorrow', 'checkOut', 1],
  ])
    for (const row of data[key].data) {
      const b = records.find((r) => sid(r._id) === row._id);
      expect(b[field]).toBe(addDays(dateInTimezone(now(), b.bookedTerms.timezone), offset));
    }
  expect(await Report.countDocuments({ status: 'resolved' })).toBeGreaterThan(0);
  expect(await AuditLog.countDocuments({ action: 'report.decision' })).toBeGreaterThan(0);
  expect(
    (await get('/listings?superhost=true', 'guest').expect(200)).body.data.every(
      (l) => l.superhost,
    ),
  ).toBe(true);
});
it('every earnings row, month, category, YTD and listing filter reconciles with raw ledger records including signed adjustments', async () => {
  const year = now().getUTCFullYear();
  const data = (await get(`/hosting/earnings?year=${year}&limit=50`).expect(200)).body;
  const bookings = await Booking.find({ hostId: fixtureId(2) }).lean(),
    ledger = await LedgerEntry.find({ hostId: fixtureId(2) }).lean();
  const categories = ['upcoming', 'pending', 'available', 'paid_out', 'net'];
  const expected = Object.fromEntries(categories.map((k) => [k, 0]));
  const months = Object.fromEntries(data.months.map((m) => [m.month, { ...expected }]));
  const ytd = { ...expected };
  for (const entry of ledger) {
    const b = bookings.find((b) => sid(b._id) === sid(entry.bookingId));
    if (!b.checkIn.startsWith(String(year))) continue;
    const cat =
      entry.status === 'pending' && b.bookedTerms.scheduledCheckInAt > now()
        ? 'upcoming'
        : entry.status;
    for (const target of [
      expected,
      months[b.checkIn.slice(0, 7)],
      ...(b.checkIn <= data.through ? [ytd] : []),
    ]) {
      target[cat] += entry.amount;
      target.net += entry.amount;
    }
  }
  expect(data.totals).toEqual(expected);
  expect(data.ytd).toEqual(ytd);
  for (const m of data.months) expect(m).toEqual({ month: m.month, ...months[m.month] });
  for (const row of data.rows) {
    const entries = ledger.filter((e) => sid(e.bookingId) === row.bookingId);
    expect(row.net).toBe(sum(entries, 'amount'));
    expect(row.gross + row.adjustments).toBe(row.net);
  }
  const filtered = (
    await get(`/hosting/earnings?year=${year}&listingId=${fixtureId(1001)}`).expect(200)
  ).body;
  expect(filtered.rows.every((r) => r.listingId === fixtureId(1001))).toBe(true);
  const exported = await get(`/hosting/earnings.csv?year=${year}`).expect(200);
  expect(exported.text.split('\r\n').length - 2).toBe(data.total);
  await get(`/hosting/earnings?listingId=${fixtureId(1046)}`).expect(403);
});
it('insight counts and all ratios reconcile with raw historical nights, bookings, views and published reviews', async () => {
  for (const days of [30, 90]) {
    const data = (await get(`/hosting/insights?days=${days}`).expect(200)).body;
    const [nights, views, bookings, reviews, listings] = await Promise.all([
      ReservedNight.find().lean(),
      ListingStatsDaily.find().lean(),
      Booking.find().lean(),
      Review.find().lean(),
      Listing.find().lean(),
    ]);
    for (const row of data.rows) {
      const own = (r) => sid(r.listingId) === row.listingId,
        inRange = (d) => d >= data.from && d < data.to;
      const reserved = nights.filter((n) => own(n) && inRange(n.date)),
        booked = reserved.filter((n) => n.kind === 'booking'),
        blocks = reserved.filter((n) => n.kind === 'block');
      const listing = listings.find((l) => sid(l._id) === row.listingId),
        published = listing.publishedAt.toISOString().slice(0, 10);
      const start = published > data.from ? published : data.from,
        bookable =
          Math.max(0, start < data.to ? nightRange(start, data.to).length : 0) - blocks.length;
      expect(row.bookedNights).toBe(booked.length);
      expect(row.blockedNights).toBe(blocks.length);
      expect(row.bookableNights).toBe(bookable);
      expect(row.occupancy).toBe(bookable ? booked.length / bookable : null);
      const count = sum(
        views.filter((v) => own(v) && inRange(v.date)),
        'views',
      );
      expect(row.views).toBe(count);
      const cohort = bookings.filter(
          (b) => own(b) && inRange(b.createdAt.toISOString().slice(0, 10)),
        ),
        confirmed = cohort.filter(
          (b) => b.payment?.paidAt && b.statusHistory.some((h) => h.status === 'confirmed'),
        );
      expect(row.bookings).toBe(cohort.length);
      expect(row.conversions).toBe(confirmed.length);
      expect(row.conversion).toBe(count ? confirmed.length / count : null);
      let accommodation = 0;
      for (const b of bookings.filter(own)) {
        const dates = booked.filter((n) => sid(n.bookingId) === sid(b._id)).map((n) => n.date);
        const value = sum(
          b.priceSnapshot.perNight.filter((n) => dates.includes(n.date)),
          'price',
        );
        accommodation += Math.round(
          (value * b.priceSnapshot.discounted) / b.priceSnapshot.accommodation,
        );
      }
      expect(row.accommodation).toBe(accommodation);
      expect(row.averageNightlyRate).toBe(
        booked.length ? Math.round(accommodation / booked.length) : null,
      );
      const feedback = reviews.filter(
        (r) =>
          own(r) &&
          r.direction === 'guest_to_listing' &&
          !r.hiddenAt &&
          r.publishedAt &&
          inRange(r.publishedAt.toISOString().slice(0, 10)),
      );
      expect(row.reviewCount).toBe(feedback.length);
      expect(row.rating).toBe(
        feedback.length
          ? feedback.reduce((s, r) => s + r.ratings.overall, 0) / feedback.length
          : null,
      );
      for (const month of row.ratingTrend) {
        const r = feedback.filter((r) => r.publishedAt.toISOString().startsWith(month.month));
        expect(month.reviews).toBe(r.length);
        expect(month.rating).toBe(r.reduce((s, r) => s + r.ratings.overall, 0) / r.length);
      }
    }
    await get(`/hosting/insights.csv?days=${days}`).expect(200);
  }
});
it('all admin KPIs, daily series and cities reconcile with raw booking, refund, user, view and ledger records; empty denominators stay null', async () => {
  const data = (await get('/admin/analytics', 'admin').expect(200)).body;
  const bookings = await Booking.find({
    createdAt: mongoose.trusted({ $gte: new Date(data.from), $lt: new Date(addDays(data.to, 1)) }),
  }).lean();
  const ledger = await LedgerEntry.find().lean(),
    views = await ListingStatsDaily.find({
      date: mongoose.trusted({ $gte: data.from, $lte: data.to }),
    }).lean();
  const metrics = (rows) => ({
    bookings: rows.length,
    confirmed: rows.filter((b) => b.statusHistory.some((h) => h.status === 'confirmed')).length,
    cancellations: rows.filter(
      (b) =>
        b.status.startsWith('cancelled_by_') &&
        b.statusHistory.some((h) => h.status === 'confirmed'),
    ).length,
    gmv: rows.reduce((s, b) => s + (b.payment?.paidAt ? b.priceSnapshot.total : 0), 0),
    refunds: rows.reduce(
      (s, b) =>
        s +
        b.refunds
          .filter((r) => ['succeeded', 'pending'].includes(r.status))
          .reduce((s, r) => s + r.amount, 0),
      0,
    ),
    hostNet: sum(
      ledger.filter((e) => rows.some((b) => sid(b._id) === sid(e.bookingId))),
      'amount',
    ),
  });
  const expected = metrics(bookings);
  expect(data.totals).toEqual({
    ...expected,
    net: expected.gmv - expected.refunds,
    views: sum(views, 'views'),
  });
  for (const day of data.series) {
    const m = metrics(bookings.filter((b) => b.createdAt.toISOString().startsWith(day.date)));
    expect(day).toEqual({
      date: day.date,
      ...m,
      net: m.gmv - m.refunds,
      views: sum(
        views.filter((v) => v.date === day.date),
        'views',
      ),
    });
  }
  for (const city of data.cities) {
    const m = metrics(bookings.filter((b) => b.bookedTerms.address.city === city.city));
    expect(city).toEqual({ city: city.city, ...m, net: m.gmv - m.refunds, views: 0 });
  }
  expect(data.cancellationRate).toBe(
    expected.confirmed ? expected.cancellations / expected.confirmed : null,
  );
  expect(data.conversion).toBe(data.totals.views ? expected.confirmed / data.totals.views : null);
  expect(data.users).toBe(
    await User.countDocuments({
      createdAt: mongoose.trusted({
        $gte: new Date(data.from),
        $lt: new Date(addDays(data.to, 1)),
      }),
    }),
  );
  const activeHosts = (await User.find({ status: 'active' }).lean()).map((u) => sid(u._id));
  const visibleListings = (await Listing.find().lean()).filter(
    (l) => l.status === 'listed' && !l.deletedAt && activeHosts.includes(sid(l.hostId)),
  );
  expect(data.activeListings).toBe(visibleListings.length);
  const exported = await get('/admin/analytics.csv', 'admin').expect(200);
  const csv = exported.text
    .trim()
    .split('\r\n')
    .slice(1)
    .map((line) => line.split(',').map((v) => v.slice(1, -1)));
  expect(csv.reduce((s, r) => s + Number(r[4]), 0)).toBe(expected.gmv);
  const empty = (await get('/admin/analytics?from=2001-01-01&to=2001-01-02', 'admin').expect(200))
    .body;
  expect(empty.conversion).toBe(null);
  expect(empty.cancellationRate).toBe(null);
  await get('/admin/analytics?from=2028-02-01', 'admin').expect(400);
});
it('simulated payout preferences reject credentials, persist privately and isolate host ownership', async () => {
  const req = (body) =>
    request(app)
      .patch('/api/hosting/payouts')
      .set('Cookie', cookies.host)
      .set('Origin', env.APP_URL)
      .send(body);
  await req({ method: 'demo_transfer', schedule: 'monthly', bankAccount: '123' }).expect(400);
  await req({ method: 'demo_transfer', schedule: 'monthly' }).expect(200);
  expect((await get('/hosting/payouts').expect(200)).body).toEqual({
    method: 'demo_transfer',
    schedule: 'monthly',
    simulated: true,
  });
  expect((await get(`/users/${fixtureId(2)}`, 'guest').expect(200)).body).not.toHaveProperty(
    'payoutPreferences',
  );
});
