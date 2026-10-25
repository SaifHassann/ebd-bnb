import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { createSession } from '../../src/services/sessionService.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { Booking } from '../../src/models/Booking.js';
import { Listing } from '../../src/models/Listing.js';
import { LedgerEntry } from '../../src/models/LedgerEntry.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { User } from '../../src/models/User.js';
import { Review } from '../../src/models/Review.js';
import { Message, Notification } from '../../src/models/BookingCommunication.js';
import { setClock, resetClock } from '../../src/utils/clock.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close,
  cookies,
  instant = new Date('2028-06-01T12:00:00Z');
const send = (method, path, body = {}, who = 'guest') => {
  const client = request(app);
  return client[method](`/api${path}`)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookies[who] ?? '')
    .send(body);
};
const id = fixtureId(70001),
  pendingId = fixtureId(70005),
  listingId = fixtureId(1001);
beforeAll(async () => {
  setClock(() => instant);
  close = await connectDatabase(env, logger);
  cookies = {};
  const pending = await User.create({
    firstName: 'Unverified',
    lastName: 'Reader',
    email: 'unverified@experience.test',
  });
  for (const [name, uid] of [
    ['guest', fixtureId(1)],
    ['host', fixtureId(2)],
    ['admin', fixtureId(3)],
    ['other', fixtureId(4)],
    ['unverified', pending._id],
  ])
    cookies[name] = `ebd_at=${(await createSession(uid, {}, env)).accessToken}`;
});
afterAll(async () => {
  resetClock();
  await close?.();
});
it('seed has five coherent demo bookings, reserved history, ledger and a published pair of reviews', async () => {
  const bookings = await Booking.find({ guestId: fixtureId(1) })
    .sort({ _id: 1 })
    .lean();
  expect(bookings.map((b) => b.status)).toEqual([
    'confirmed',
    'completed',
    'completed',
    'cancelled_by_guest',
    'requested',
  ]);
  expect(bookings[0].checkIn).toBe('2028-07-06');
  expect(bookings[4].requestExpiresAt > instant).toBe(true);
  expect(bookings[2].reviewWindowClosesAt > instant).toBe(true);
  for (const b of bookings) {
    expect(await ReservedNight.countDocuments({ bookingId: b._id })).toBe(
      ['confirmed', 'completed'].includes(b.status) ? b.nights : 0,
    );
    const rows = await LedgerEntry.find({ bookingId: b._id });
    expect(rows.reduce((s, row) => s + row.amount, 0)).toBe(
      ['confirmed', 'completed'].includes(b.status) ? b.priceSnapshot.hostPayout : 0,
    );
    expect(b.priceSnapshot.currency).toBe('USD');
  }
  expect(
    await Review.countDocuments({
      bookingId: bookings[1]._id,
      publishedAt: mongoose.trusted({ $ne: null }),
    }),
  ).toBe(2);
});
it('guidebooks are editable by the verified owner/admin and readable only on a confirmed verified guest trip', async () => {
  const values = {
    wifiName: 'Private Wi-Fi',
    wifiPassword: 'private-demo-only',
    houseManual: 'Quiet hours after ten.',
    recommendations: 'Visit the local bakery.',
  };
  await send('put', `/listings/${listingId}/guidebook`, values, 'host').expect(200);
  expect(
    (await send('get', `/hosting/listings/${listingId}/guidebook`, {}, 'host').expect(200)).body
      .guidebook,
  ).toEqual(values);
  for (const who of ['visitor', 'unverified', 'other', 'guest'])
    await send('get', `/hosting/listings/${listingId}/guidebook`, {}, who).expect(
      who === 'visitor' ? 401 : 403,
    );
  expect((await send('get', `/bookings/${id}`).expect(200)).body.guidebook).toEqual(values);
  for (const bid of [fixtureId(70002), fixtureId(70003), fixtureId(70004), pendingId]) {
    const detail = (await send('get', `/bookings/${bid}`).expect(200)).body;
    expect(detail).not.toHaveProperty('guidebook');
    expect(detail.bookedTerms.address.line1).toBeUndefined();
  }
  await User.updateOne({ _id: fixtureId(1) }, { $unset: { emailVerifiedAt: 1 } });
  expect((await send('get', `/bookings/${id}`).expect(200)).body).not.toHaveProperty('guidebook');
  await User.updateOne({ _id: fixtureId(1) }, { $set: { emailVerifiedAt: instant } });
  expect(
    JSON.stringify((await send('get', `/listings/${listingId}`, {}, 'visitor').expect(200)).body),
  ).not.toContain('private-demo-only');
  await send('put', `/listings/${listingId}/guidebook`, values, 'admin').expect(200);
  await send('put', `/listings/${fixtureId(999999)}/guidebook`, values, 'host').expect(404);
});
it('the request card exposes published host reviews and a working masked participant-only conversation', async () => {
  const detail = (await send('get', `/bookings/${pendingId}`, {}, 'host').expect(200)).body;
  expect(detail.guest.firstName).toBe('Nour');
  expect(detail.guest.emailVerifiedAt).toBeTruthy();
  expect(detail.guest.email).toBeUndefined();
  const reviews = (
    await send('get', `/bookings/${pendingId}/guest-reviews`, {}, 'host').expect(200)
  ).body;
  expect(reviews.total).toBe(1);
  expect(reviews.average).toBe(5);
  expect(reviews.data[0].authorName).toBe('Salma');
  await Review.updateMany({ direction: 'host_to_guest' }, { $unset: { publishedAt: 1 } });
  expect(
    (await send('get', `/bookings/${pendingId}/guest-reviews`, {}, 'host').expect(200)).body.total,
  ).toBe(0);
  await Review.updateMany({ direction: 'host_to_guest' }, { $set: { publishedAt: instant } });
  const path = `/conversations/${detail.conversationId}/messages`;
  for (const who of ['other', 'admin']) {
    await send('get', path, {}, who).expect(403);
    await send('post', path, { body: 'Hello' }, who).expect(403);
  }
  const message = (
    await send(
      'post',
      path,
      { body: 'Hello! Email me at host@example.com or +20 101 234 5678.' },
      'host',
    ).expect(201)
  ).body;
  expect(message.body).toContain('[hidden until booking is confirmed]');
  expect(message.body).not.toContain('host@example.com');
  const first = (await send('get', `${path}?limit=1`).expect(200)).body;
  expect(first.data[0]._id).toBe(message._id);
  expect(first.nextCursor).toBeTruthy();
  expect(
    (await send('get', `${path}?before=${first.nextCursor}&limit=1`).expect(200)).body.data[0]._id,
  ).not.toBe(message._id);
  await send('post', '/reports', {
    targetType: 'message',
    targetId: message._id,
    bookingId: pendingId,
    reason: 'spam',
    details: 'This message needs a support review.',
  }).expect(201);
  await send('post', '/reports', {
    targetType: 'message',
    targetId: message._id,
    bookingId: id,
    reason: 'spam',
    details: 'This message needs a support review.',
  }).expect(400);
  expect((await Message.findById(message._id)).body).not.toContain('host@example.com');
});
it('confirmed conversations retain contact details, messaging has a per-user limit, and notifications are self-only', async () => {
  const b = (await send('get', `/bookings/${id}`).expect(200)).body;
  const path = `/conversations/${b.conversationId}/messages`;
  expect(
    (await send('post', path, { body: 'Meet me: guest@example.com' }).expect(201)).body.body,
  ).toContain('guest@example.com');
  for (let i = 0; i < 29; i++)
    await send('post', path, { body: `Arrival update ${i}` }).expect(201);
  await send('post', path, { body: 'Over the rate limit' }).expect(429);
  const own = (await send('get', '/notifications?limit=50', {}, 'host').expect(200)).body;
  expect(own.data.every((n) => !n.userId)).toBe(true);
  const guestNotification = await Notification.findOne({ userId: fixtureId(1), readAt: null });
  await send(
    'post',
    '/notifications/read',
    { ids: [String(guestNotification._id)] },
    'host',
  ).expect(200);
  expect((await Notification.findById(guestNotification._id)).readAt).toBeUndefined();
  await send('post', '/notifications/read', { ids: [own.data[0]._id] }, 'host').expect(200);
  await send('post', '/notifications/read', { all: true }, 'host').expect(200);
  expect(
    (await send('get', '/notifications/unread-count', {}, 'host').expect(200)).body.count,
  ).toBe(0);
  instant = new Date(instant.getTime() + 60001);
  await send('post', path, { body: 'Window reset' }).expect(201);
});
it('support context is authorized and User 360 booking sections are paginated and admin-only', async () => {
  const input = {
    targetType: 'listing',
    targetId: listingId,
    bookingId: id,
    reason: 'other',
    details: 'Please help confirm the arrival arrangements.',
  };
  await send('post', '/reports', input).expect(201);
  // Historical stays keep their support route even after a listing is soft-deleted.
  await Listing.updateOne({ _id: listingId }, { $set: { deletedAt: instant } });
  await send('post', '/reports', input).expect(201);
  await send('post', '/reports', { ...input, bookingId: undefined }).expect(404);
  await Listing.updateOne({ _id: listingId }, { $set: { deletedAt: null } });
  await send('post', '/reports', input, 'unverified').expect(403);
  await send('post', '/reports', input, 'other').expect(403);
  await send('post', '/reports', { ...input, targetId: fixtureId(1003) }).expect(400);
  await send('post', '/reports', {
    ...input,
    bookingId: undefined,
    targetId: fixtureId(999999),
  }).expect(404);
  const page = (
    await send(
      'get',
      `/admin/users/${fixtureId(1)}/bookings?role=guest&limit=2`,
      {},
      'admin',
    ).expect(200)
  ).body;
  expect(page.total).toBe(5);
  expect(page.data).toHaveLength(2);
  expect(
    (await send('get', `/admin/users/${fixtureId(2)}/bookings?role=host`, {}, 'admin').expect(200))
      .body.total,
  ).toBe(5);
  await send('get', `/admin/users/${fixtureId(1)}/bookings`).expect(403);
});
