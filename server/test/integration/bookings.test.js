import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { Booking } from '../../src/models/Booking.js';
import { Listing } from '../../src/models/Listing.js';
import { User } from '../../src/models/User.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { Notification, Message, Conversation } from '../../src/models/BookingCommunication.js';
import { createSession } from '../../src/services/sessionService.js';
import { runBookingJobs } from '../../src/jobs/bookings.js';
import { setClock, resetClock } from '../../src/utils/clock.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close, listing, guestCookie, hostCookie, otherCookie, pendingCookie;
const uid = fixtureId(1),
  hid = fixtureId(2);
let instant;
const cookie = async (id) => `ebd_at=${(await createSession(id, {}, env)).accessToken}`;
const send = (method, path, body = {}, who = guestCookie, key = 'booking-test-key') => {
  const client = request(app);
  return client[method](`/api${path}`)
    .set('Origin', env.APP_URL)
    .set('Cookie', who)
    .set('Idempotency-Key', key)
    .send(body);
};
const trip = () => ({
  listingId: String(listing._id),
  checkIn: '2028-06-10',
  checkOut: '2028-06-13',
  adults: 2,
  messageToHost: 'A quiet weekend with my partner.',
});
const create = async (key = 'booking-test-key') =>
  (await send('post', '/bookings', trip(), guestCookie, key).expect(201)).body;
beforeAll(async () => {
  close = await connectDatabase(env, logger);
});
beforeEach(async () => {
  vi.restoreAllMocks();
  instant = new Date('2028-06-01T12:00:00Z');
  setClock(() => instant);
  await Promise.all([
    Booking.deleteMany({}),
    Notification.deleteMany({}),
    Message.deleteMany({}),
    Conversation.deleteMany({}),
  ]);
  const source = await Listing.findById(fixtureId(1001))
    .select('+location +checkInInstructions')
    .lean();
  delete source._id;
  listing = await Listing.create({
    ...source,
    settings: { ...source.settings, minNights: 1, advanceNoticeDays: 0, instantBook: true },
  });
  guestCookie = await cookie(uid);
  hostCookie = await cookie(hid);
  otherCookie = await cookie(fixtureId(4));
  const pending = await User.create({
    firstName: 'Pending',
    lastName: 'Booking',
    email: `${new mongoose.Types.ObjectId()}@booking.test`,
  });
  pendingCookie = await cookie(pending._id);
});
afterAll(async () => {
  vi.restoreAllMocks();
  resetClock();
  await close?.();
});
it('BKG-4 has exactly one instant winner in five rounds of ten concurrent HTTP creations', async () => {
  for (let round = 0; round < 5; round++) {
    const checkIn = `2028-07-${String(1 + round * 4).padStart(2, '0')}`,
      checkOut = `2028-07-${String(4 + round * 4).padStart(2, '0')}`;
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        send(
          'post',
          '/bookings',
          { ...trip(), checkIn, checkOut },
          guestCookie,
          `race-${round}-${i}-key`,
        ),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, ...Array(9).fill(409)]);
    expect(await ReservedNight.countDocuments({ listingId: listing._id })).toBe((round + 1) * 3);
  }
  expect(await Booking.countDocuments()).toBe(5);
  expect(await Notification.countDocuments()).toBe(10);
});
it('creation is idempotent, ignores totals, rejects changed reuse, and protects private terms', async () => {
  const first = (
    await send('post', '/bookings', {
      ...trip(),
      total: 1,
      priceSnapshot: { total: 1 },
      hostId: uid,
      status: 'confirmed',
    }).expect(201)
  ).body;
  const same = await create();
  expect(same._id).toBe(first._id);
  expect(first.priceSnapshot.total).toBeGreaterThan(1);
  expect(first.status).toBe('pending_payment');
  expect(first.holdExpiresAt).toBe('2028-06-01T12:15:00.000Z');
  expect(first.bookedTerms.location).toBeUndefined();
  expect(first.bookedTerms.address.line1).toBeUndefined();
  expect(first.requestHash).toBeUndefined();
  expect(first.idempotencyKey).toBeUndefined();
  await send('post', '/bookings', { ...trip(), adults: 1 }).expect(409);
  expect(await Booking.countDocuments()).toBe(1);
  expect(await Message.countDocuments({ kind: 'system' })).toBe(1);
  await send('get', `/bookings/${first._id}`, {}, otherCookie).expect(403);
  await send('get', '/bookings/bad').expect(400);
  await send('get', `/bookings/${fixtureId(999999)}`).expect(404);
  await request(app).post('/api/bookings').set('Origin', env.APP_URL).send(trip()).expect(401);
  await send('post', '/bookings', trip(), pendingCookie).expect(403);
  await send('post', '/bookings', trip(), hostCookie).expect(403);
  await send('post', '/bookings', { ...trip(), unknown: true }).expect(400);
  await send('post', '/bookings', trip(), guestCookie, 'short').expect(400);
  await send('get', '/bookings?role=host').expect(403);
  expect((await send('get', '/bookings?role=guest&tab=upcoming').expect(200)).body.total).toBe(1);
});
it('expired holds reconcile on read and acquisition without cron, with one durable event', async () => {
  const first = await create();
  instant = new Date('2028-06-01T12:16:00Z');
  guestCookie = await cookie(uid);
  const calendar = await request(app)
    .get(`/api/listings/${listing._id}/calendar?from=2028-06-10&to=2028-06-13`)
    .expect(200);
  expect(calendar.body.data.every((d) => d.available)).toBe(true);
  expect((await Booking.findById(first._id)).status).toBe('expired');
  expect((await send('get', `/bookings/${first._id}`).expect(200)).body.status).toBe('expired');
  expect(await Message.countDocuments({ kind: 'system' })).toBe(2);
  const second = await create('second-booking-key');
  expect(second.status).toBe('pending_payment');
  instant = new Date('2028-06-01T12:32:00Z');
  guestCookie = await cookie(uid);
  const third = await create('third-booking-key');
  expect(third.status).toBe('pending_payment');
  expect((await Booking.findById(second._id)).status).toBe('expired');
  expect(await ReservedNight.countDocuments({ listingId: listing._id })).toBe(3);
});
it('requests coexist without holds; competing acceptances have one winner and accepted holds expire', async () => {
  await Listing.updateOne({ _id: listing._id }, { 'settings.instantBook': false });
  await send('post', '/bookings', { ...trip(), messageToHost: '' }).expect(400);
  const requests = await Promise.all(
    Array.from({ length: 10 }, (_, i) => create(`request-${i}-key`)),
  );
  expect(await ReservedNight.countDocuments({ listingId: listing._id })).toBe(0);
  const accepted = await Promise.all(
    requests.map((b) =>
      send('post', `/bookings/${b._id}/decision`, { decision: 'accept' }, hostCookie),
    ),
  );
  expect(accepted.map((r) => r.status).sort()).toEqual([200, ...Array(9).fill(409)]);
  const winner = accepted.find((r) => r.status === 200).body;
  expect(winner.holdExpiresAt).toBe('2028-06-02T12:00:00.000Z');
  expect(
    (await send('get', '/bookings?role=host&tab=pending', {}, hostCookie).expect(200)).body.total,
  ).toBe(9);
  instant = new Date('2028-06-02T12:00:00Z');
  await runBookingJobs(app.locals);
  await runBookingJobs(app.locals);
  expect(await Booking.countDocuments({ status: 'expired' })).toBe(10);
  expect(await ReservedNight.countDocuments({ listingId: listing._id })).toBe(0);
  expect((await Booking.findById(winner._id)).statusHistory.map((h) => h.status)).toEqual([
    'requested',
    'pending_payment',
    'expired',
  ]);
});
it('withdraw/decline are guarded, message content is masked, and host blocks win against acceptance', async () => {
  await Listing.updateOne({ _id: listing._id }, { 'settings.instantBook': false });
  const withdrawn = await create();
  await send('post', `/bookings/${withdrawn._id}/withdrawal`, {}, hostCookie).expect(403);
  await send('post', `/bookings/${withdrawn._id}/withdrawal`).expect(200);
  await send('post', `/bookings/${withdrawn._id}/withdrawal`).expect(409);
  const declined = await create('decline-request-key');
  await send(
    'post',
    `/bookings/${declined._id}/decision`,
    {
      decision: 'decline',
      message: 'Contact +20 101 234 5678 or me@example.com at https://example.com',
    },
    hostCookie,
  ).expect(200);
  expect(JSON.stringify(await Message.find().lean())).not.toContain('me@example.com');
  await send(
    'post',
    `/bookings/${declined._id}/decision`,
    { decision: 'accept' },
    hostCookie,
  ).expect(409);
  const blocked = await create('blocked-request-key');
  await send(
    'put',
    `/listings/${listing._id}/calendar`,
    { start: '2028-06-11', end: '2028-06-12', action: 'block' },
    hostCookie,
  ).expect(200);
  await send(
    'post',
    `/bookings/${blocked._id}/decision`,
    { decision: 'accept' },
    hostCookie,
  ).expect(409);
  expect((await Booking.findById(blocked._id)).status).toBe('requested');
});
it('caps both deadlines at check-in, rejects same-day past check-in, and completes at scheduled checkout', async () => {
  instant = new Date('2028-06-10T11:50:00Z');
  guestCookie = await cookie(uid);
  const hold = await create();
  expect(hold.holdExpiresAt).toBe(hold.bookedTerms.scheduledCheckInAt);
  instant = new Date(hold.bookedTerms.scheduledCheckInAt);
  guestCookie = await cookie(uid);
  await send('post', '/bookings', trip(), guestCookie, 'past-check-in-key').expect(409);
  await Listing.updateOne({ _id: listing._id }, { 'settings.instantBook': false });
  instant = new Date('2028-06-10T11:40:00Z');
  guestCookie = await cookie(uid);
  const pending = await create('capped-request-key');
  expect(pending.requestExpiresAt).toBe(pending.bookedTerms.scheduledCheckInAt);
  await Booking.updateOne({ _id: hold._id }, { status: 'confirmed' });
  instant = new Date(hold.bookedTerms.scheduledCheckOutAt);
  guestCookie = await cookie(uid);
  const completed = (await send('get', `/bookings/${hold._id}`).expect(200)).body;
  expect(completed.status).toBe('completed');
  expect(new Date(completed.reviewWindowClosesAt) - instant).toBe(14 * 86400000);
  expect((await send('get', '/bookings?tab=past').expect(200)).body.total).toBe(1);
});
it('notification failure aborts booking and inventory; delivery failure never rolls back committed state', async () => {
  vi.spyOn(Notification, 'create').mockRejectedValueOnce(new Error('durable store unavailable'));
  await send('post', '/bookings', trip()).expect(500);
  expect(await Booking.countDocuments()).toBe(0);
  expect(await ReservedNight.countDocuments({ listingId: listing._id })).toBe(0);
  expect(await Message.countDocuments()).toBe(0);
  app.locals.io = {
    to: () => {
      throw new Error('socket offline');
    },
  };
  const saved = await create();
  expect(saved.status).toBe('pending_payment');
  delete app.locals.io;
  expect(await Notification.countDocuments()).toBe(2);
});
it('delete is blocked by active requests and live holds; suspension forbids new acquisition', async () => {
  await create();
  await send('delete', `/listings/${listing._id}`, {}, hostCookie).expect(409);
  await Listing.updateOne({ _id: listing._id }, { status: 'suspended' });
  await send(
    'post',
    '/bookings',
    { ...trip(), checkIn: '2028-08-01', checkOut: '2028-08-04' },
    guestCookie,
    'suspended-new-key',
  ).expect(409);
});
it('simultaneous host acceptance and calendar blocking have one inventory winner', async () => {
  await Listing.updateOne({ _id: listing._id }, { 'settings.instantBook': false });
  const pending = await create();
  const results = await Promise.all([
    send('post', `/bookings/${pending._id}/decision`, { decision: 'accept' }, hostCookie),
    send(
      'put',
      `/listings/${listing._id}/calendar`,
      { start: '2028-06-10', end: '2028-06-13', action: 'block' },
      hostCookie,
    ),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  const rows = await ReservedNight.find({ listingId: listing._id }).lean();
  expect(rows).toHaveLength(3);
  expect(new Set(rows.map((row) => row.kind)).size).toBe(1);
  const stored = await Booking.findById(pending._id);
  expect(stored.status).toBe(results[0].status === 200 ? 'pending_payment' : 'requested');
});
