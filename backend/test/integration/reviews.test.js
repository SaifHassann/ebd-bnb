import { beforeAll, beforeEach, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { REVIEW_CATEGORIES } from '@ebd/shared';
import { createApp } from '../../app.js';
import { connectDatabase } from '../../db.js';
import { createLogger } from '../../config/logger.js';
import { createSession } from '../../services/sessionService.js';
import {
  recomputeRatingSummary,
  reconcileReviewWindows,
} from '../../services/reviewLifecycleService.js';
import { runBookingJobs } from '../../jobs/bookings.js';
import { Review } from '../../models/Review.js';
import { Listing } from '../../models/Listing.js';
import { Booking } from '../../models/Booking.js';
import { User } from '../../models/User.js';
import { Notification } from '../../models/BookingCommunication.js';
import { fixtureId } from '../../seed/fixtures.js';
import { setClock, resetClock } from '../../utils/clock.js';
import { testEnv } from '../helpers.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
const bid = fixtureId(70003),
  listingId = fixtureId(1001),
  origin = new Date('2028-06-01T12:00:00Z');
let close, cookies, instant, pendingId;
const guestReview = {
  ratings: {
    overall: 4,
    ...Object.fromEntries(REVIEW_CATEGORIES.map(([key], i) => [key, i % 2 ? 5 : 4])),
  },
  comment: 'A comfortable stay with helpful arrival instructions and a lovely neighbourhood.',
};
const hostReview = {
  ratings: { overall: 5 },
  comment: 'A thoughtful guest who communicated clearly and left everything tidy.',
};
function send(method, path, body = {}, who = 'guest') {
  const client = request(app);
  return client[method](`/api${path}`)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookies[who] ?? '')
    .send(body);
}
beforeAll(async () => {
  instant = origin;
  setClock(() => instant);
  close = await connectDatabase(env, logger);
  pendingId = (
    await User.create({ firstName: 'Pending', lastName: 'Reviewer', email: 'pending@reviews.test' })
  )._id;
});
beforeEach(async () => {
  vi.restoreAllMocks();
  instant = origin;
  await Review.deleteMany({ bookingId: bid });
  await Notification.deleteMany({
    type: mongoose.trusted({ $in: ['review_received', 'review_published'] }),
  });
  await recomputeRatingSummary(listingId);
  cookies = {};
  for (const [name, id] of [
    ['guest', fixtureId(1)],
    ['host', fixtureId(2)],
    ['other', fixtureId(4)],
    ['admin', fixtureId(3)],
    ['pending', pendingId],
  ])
    cookies[name] = `ebd_at=${(await createSession(id, {}, env)).accessToken}`;
});
afterAll(async () => {
  vi.restoreAllMocks();
  resetClock();
  await close?.();
});
it('eligibility, strict directional ratings, identity and window boundaries are authoritative', async () => {
  for (const who of ['visitor', 'pending', 'other', 'admin'])
    await send('post', `/bookings/${bid}/reviews`, guestReview, who).expect(
      who === 'visitor' ? 401 : 403,
    );
  await send('post', `/bookings/${fixtureId(70001)}/reviews`, guestReview).expect(403);
  await send('post', `/bookings/${bid}/reviews`, hostReview).expect(400);
  await send('post', `/bookings/${bid}/reviews`, guestReview, 'host').expect(400);
  await send('post', `/bookings/${bid}/reviews`, {
    ...guestReview,
    ratings: { ...guestReview.ratings, overall: 3.5 },
  }).expect(400);
  await send('post', '/bookings/bad/reviews', guestReview).expect(400);
  await send('post', `/bookings/${fixtureId(999999)}/reviews`, guestReview).expect(404);
  const closes = (await Booking.findById(bid)).reviewWindowClosesAt;
  instant = new Date(closes.getTime() - 1);
  cookies.guest = `ebd_at=${(await createSession(fixtureId(1), {}, env)).accessToken}`;
  expect((await send('get', `/bookings/${bid}/reviews`).expect(200)).body.eligible).toBe(true);
  instant = closes;
  expect((await send('get', `/bookings/${bid}/reviews`).expect(200)).body.eligible).toBe(false);
  await send('post', `/bookings/${bid}/reviews`, guestReview).expect(403);
});
it('double-blind reviews stay private until the second side submits; all category averages are recomputed', async () => {
  const baseline = (await Listing.findById(listingId)).ratingSummary.count;
  const first = (await send('post', `/bookings/${bid}/reviews`, guestReview).expect(201)).body;
  expect(first.publishedAt).toBeUndefined();
  expect((await send('get', `/bookings/${bid}/reviews`).expect(200)).body.ownReview.comment).toBe(
    guestReview.comment,
  );
  const hostStatus = (await send('get', `/bookings/${bid}/reviews`, {}, 'host').expect(200)).body;
  expect(hostStatus.ownReview).toBeNull();
  expect(JSON.stringify(hostStatus)).not.toContain(guestReview.comment);
  for (const path of [
    `/listings/${listingId}/reviews`,
    `/users/${fixtureId(2)}/reviews`,
    '/hosting/reviews',
  ]) {
    const response = await send(
      'get',
      path,
      {},
      path.startsWith('/hosting') ? 'host' : 'visitor',
    ).expect(200);
    expect(response.body.data.some((review) => review._id === first._id)).toBe(false);
  }
  expect((await Listing.findById(listingId)).ratingSummary.count).toBe(baseline);
  await send('post', `/bookings/${bid}/reviews`, guestReview).expect(409);
  await send('post', `/bookings/${bid}/reviews`, hostReview, 'host').expect(201);
  const pair = await Review.find({ bookingId: bid }).lean();
  expect(pair.every((review) => review.publishedAt)).toBe(true);
  const summary = (await Listing.findById(listingId)).ratingSummary;
  const published = await Review.find({
    listingId,
    direction: 'guest_to_listing',
    publishedAt: mongoose.trusted({ $lte: instant }),
    hiddenAt: null,
  }).lean();
  expect(summary.count).toBe(baseline + 1);
  expect(summary.avg).toBe(
    published.reduce((sum, review) => sum + review.ratings.overall, 0) / published.length,
  );
  for (const [key] of REVIEW_CATEGORIES)
    expect(summary.categories.get(key)).toBe(
      published.reduce((sum, review) => sum + review.ratings[key], 0) / published.length,
    );
  expect(await Notification.countDocuments({ type: 'review_received' })).toBe(2);
  await runBookingJobs(app.locals);
  await runBookingJobs(app.locals);
  expect(await Notification.countDocuments({ type: 'review_received' })).toBe(2);
});
it('a single review publishes on a read at the exact deadline and the hourly job is idempotent', async () => {
  await send('post', `/bookings/${bid}/reviews`, guestReview).expect(201);
  const closes = (await Booking.findById(bid)).reviewWindowClosesAt;
  instant = new Date(closes.getTime() - 1);
  await reconcileReviewWindows({}, app.locals);
  expect((await Review.findOne({ bookingId: bid })).publishedAt).toBeUndefined();
  instant = closes;
  const list = (await send('get', `/listings/${listingId}/reviews`, {}, 'visitor').expect(200))
    .body;
  expect(list.data.some((review) => review.comment === guestReview.comment)).toBe(true);
  await runBookingJobs(app.locals);
  expect(await Notification.countDocuments({ type: 'review_received' })).toBe(1);
});
it('concurrent submissions serialize publication and duplicate attempts have one winner', async () => {
  const results = await Promise.all([
    send('post', `/bookings/${bid}/reviews`, guestReview),
    send('post', `/bookings/${bid}/reviews`, hostReview, 'host'),
  ]);
  expect(results.map((result) => result.status)).toEqual([201, 201]);
  expect(
    await Review.countDocuments({ bookingId: bid, publishedAt: mongoose.trusted({ $ne: null }) }),
  ).toBe(2);
  await Review.deleteMany({ bookingId: bid });
  const duplicates = await Promise.all([
    send('post', `/bookings/${bid}/reviews`, guestReview),
    send('post', `/bookings/${bid}/reviews`, guestReview),
  ]);
  expect(duplicates.map((result) => result.status).sort()).toEqual([201, 409]);
});
it('publication rolls back with notification failure and host responses/reporting enforce visibility and ownership', async () => {
  const first = (await send('post', `/bookings/${bid}/reviews`, guestReview).expect(201)).body;
  await send('post', `/reviews/${first._id}/response`, { text: 'Thank you!' }, 'host').expect(404);
  vi.spyOn(Notification, 'create').mockRejectedValueOnce(new Error('Storage failed'));
  await send('post', `/bookings/${bid}/reviews`, hostReview, 'host').expect(500);
  expect(await Review.countDocuments({ bookingId: bid })).toBe(1);
  expect((await Review.findById(first._id)).publishedAt).toBeUndefined();
  vi.restoreAllMocks();
  await send('post', `/bookings/${bid}/reviews`, hostReview, 'host').expect(201);
  for (const who of ['guest', 'other', 'admin'])
    await send('post', `/reviews/${first._id}/response`, { text: 'Thank you!' }, who).expect(403);
  const results = await Promise.all([
    send(
      'post',
      `/reviews/${first._id}/response`,
      { text: 'Thank you for staying with us.' },
      'host',
    ),
    send('post', `/reviews/${first._id}/response`, { text: 'Welcome back anytime.' }, 'host'),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
  await send('post', '/reports', {
    targetType: 'review',
    targetId: first._id,
    reason: 'other',
    details: 'Please look at this review.',
  }).expect(201);
  await Review.updateOne({ _id: first._id }, { $set: { hiddenAt: instant } });
  await send('post', '/reports', {
    targetType: 'review',
    targetId: first._id,
    reason: 'other',
    details: 'Please look at this review.',
  }).expect(404);
});
it('hosting tabs expose eligible stays and own private writing without revealing the other side', async () => {
  const pending = (await send('get', '/hosting/reviews?tab=pending', {}, 'host').expect(200)).body;
  expect(pending.data.some((row) => row._id === bid && row.guest.firstName === 'Nour')).toBe(true);
  expect(JSON.stringify(pending)).not.toContain('passwordHash');
  await send('post', `/bookings/${bid}/reviews`, hostReview, 'host').expect(201);
  expect(
    (await send('get', '/hosting/reviews?tab=pending', {}, 'host').expect(200)).body.data.some(
      (row) => row._id === bid,
    ),
  ).toBe(false);
  const written = (await send('get', '/hosting/reviews?tab=written', {}, 'host').expect(200)).body;
  expect(written.data.some((row) => row.comment === hostReview.comment && !row.publishedAt)).toBe(
    true,
  );
  expect(
    JSON.stringify((await send('get', `/bookings/${bid}/reviews`).expect(200)).body),
  ).not.toContain(hostReview.comment);
  await send('get', '/hosting/reviews?tab=invalid', {}, 'host').expect(400);
  await send('get', `/users/${fixtureId(999999)}/reviews`, {}, 'visitor').expect(404);
  await send('post', `/reviews/${fixtureId(999999)}/response`, { text: 'Thanks' }, 'host').expect(
    404,
  );
});
it('deadline publication via wishlist read persists exactly once despite email and socket delivery failures', async () => {
  const first = (await send('post', `/bookings/${bid}/reviews`, guestReview).expect(201)).body;
  const wishlist = (
    await send('post', '/wishlists', { name: 'Reviews after checkout' }).expect(201)
  ).body;
  await send('put', `/wishlists/${wishlist._id}/listings/${listingId}`).expect(200);
  const baseline = (await Listing.findById(listingId)).ratingSummary.count;
  instant = (await Booking.findById(bid)).reviewWindowClosesAt;
  cookies.guest = `ebd_at=${(await createSession(fixtureId(1), {}, env)).accessToken}`;
  const io = app.locals.io,
    email = app.locals.email;
  app.locals.io = {
    to: () => ({
      emit: () => {
        throw new Error('Socket offline');
      },
    }),
  };
  app.locals.email = { ...email, send: vi.fn().mockRejectedValue(new Error('Mail offline')) };
  try {
    const detail = (await send('get', `/wishlists/${wishlist._id}`).expect(200)).body;
    expect(detail.data[0].ratingSummary.count).toBe(baseline + 1);
    expect((await Review.findById(first._id)).publishedAt).toEqual(instant);
    await send('get', `/wishlists/${wishlist._id}`).expect(200);
    expect(await Notification.countDocuments({ type: 'review_received' })).toBe(1);
  } finally {
    app.locals.io = io;
    app.locals.email = email;
  }
});

it('delivers one reminder per eligible author at 1 and 10 days, respects review preferences, and stops after submission or expiry', async () => {
  const { sendReviewReminders } = await import('../../services/reviewLifecycleService.js');
  const { DevEmail } = await import('../../models/DevEmail.js');
  const booking = await Booking.findById(bid).lean(),
    end = booking.bookedTerms.scheduledCheckOutAt.getTime();
  await Booking.updateOne({ _id: bid }, { $unset: { reviewRemindersSent: 1 } });
  const filter = { type: 'review_reminder', link: '/trips/' + bid + '/review' };
  await Notification.deleteMany(filter);
  await User.updateOne({ _id: booking.guestId }, { $set: { 'notificationPrefs.reviews': true } });
  instant = new Date(end + 86400000 - 1);
  await sendReviewReminders(app.locals);
  expect(await Notification.countDocuments(filter)).toBe(0);
  instant = new Date(end + 86400000);
  await Promise.all([sendReviewReminders(app.locals), sendReviewReminders(app.locals)]);
  expect(await Notification.countDocuments(filter)).toBe(1);
  const guest = await User.findById(booking.guestId).lean();
  expect(
    await DevEmail.countDocuments({
      to: guest.email,
      subject: 'How was your stay?',
      text: new RegExp(bid),
    }),
  ).toBe(1);
  await User.updateOne({ _id: booking.guestId }, { $set: { 'notificationPrefs.reviews': false } });
  await Review.create({
    bookingId: bid,
    listingId: booking.listingId,
    authorId: booking.hostId,
    subjectUserId: booking.guestId,
    direction: 'host_to_guest',
    ...hostReview,
  });
  instant = new Date(end + 10 * 86400000);
  await sendReviewReminders(app.locals);
  await sendReviewReminders(app.locals);
  expect(await Notification.countDocuments(filter)).toBe(2);
  expect(
    await Notification.countDocuments({
      link: '/hosting/reviews/' + bid,
      type: 'review_reminder',
      title: 'Your review window closes soon',
    }),
  ).toBe(0);
  expect(
    await DevEmail.countDocuments({
      to: guest.email,
      subject: 'Your review window closes soon',
      text: new RegExp(bid),
    }),
  ).toBe(0);
  instant = new Date(end + 14 * 86400000);
  await sendReviewReminders(app.locals);
  expect(await Notification.countDocuments(filter)).toBe(2);
});
