import { beforeAll, afterAll, beforeEach, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { calculatePrice } from '@ebd/shared';
import { createApp } from '../../src/app.js';
import { createLogger } from '../../src/config/logger.js';
import { connectDatabase } from '../../src/config/database.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { User } from '../../src/models/User.js';
import { Listing } from '../../src/models/Listing.js';
import { AuditLog } from '../../src/models/AuditLog.js';
import { Booking } from '../../src/models/Booking.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { PriceOverride } from '../../src/models/PriceOverride.js';
import { createSession } from '../../src/services/sessionService.js';
import { setClock, resetClock, now } from '../../src/utils/clock.js';
const env = testEnv();
const logger = createLogger(env);
const app = createApp({ env, logger });
let close, cookies, other, admin, unverified;
const send = (method, path, body = {}, session = cookies) =>
  request(app)[method](path).set('Origin', env.APP_URL).set('Cookie', session).send(body);
const newDraft = async (body = {}) => (await send('post', '/api/listings', body).expect(201)).body;
const getCookie = async (userId) => {
  const result = await createSession(userId, { ip: '127.0.0.1', userAgent: 'test' }, env);
  return `ebd_at=${result.accessToken}; ebd_rt=${result.refreshToken}`;
};
beforeAll(async () => {
  close = await connectDatabase(env, logger);
  setClock(() => new Date('2028-06-01T12:00:00Z'));
  cookies = await getCookie(fixtureId(1));
  other = await getCookie(fixtureId(2));
  admin = await getCookie(fixtureId(3));
  const account = await User.create({
    firstName: 'Unverified',
    lastName: 'Guest',
    email: 'unverified@writes.test',
  });
  unverified = await getCookie(account._id);
});
afterAll(async () => {
  resetClock();
  await close?.();
});
beforeEach(async () => {
  await Booking.deleteMany({});
});
function bookingFixture(listingId, status, overrides = {}) {
  return {
    code: `EBD-${new mongoose.Types.ObjectId()}`,
    listingId,
    guestId: fixtureId(2),
    hostId: fixtureId(1),
    type: 'instant',
    status,
    checkIn: '2028-06-10',
    checkOut: '2028-06-12',
    nights: 2,
    guests: { adults: 1 },
    priceSnapshot: {
      ...calculatePrice({
        checkIn: '2028-06-10',
        checkOut: '2028-06-12',
        pricing: { pricePerNight: 10000 },
      }),
      currency: 'USD',
      fees: { guestBps: 1200, hostBps: 300, taxBps: 0 },
    },
    policySnapshot: 'flexible',
    bookedTerms: {
      title: 'Booked title',
      address: { line1: 'Private street', city: 'Cairo', country: 'Egypt' },
      location: { type: 'Point', coordinates: [31, 30] },
      timezone: 'Africa/Cairo',
      checkInFrom: '15:00',
      checkInTo: '22:00',
      checkOut: '11:00',
      scheduledCheckInAt: new Date('2028-06-10T12:00:00Z'),
      scheduledCheckOutAt: new Date('2028-06-12T08:00:00Z'),
    },
    statusHistory: [{ status, at: now(), by: fixtureId(1) }],
    ...overrides,
  };
}
it('LST-1 verified guest creates 201 draft, gets private own detail/list, edits and deletes 204', async () => {
  const draft = await newDraft({
    title: 'Quiet courtyard',
    pricePerNight: 15500,
    location: { type: 'Point', coordinates: [31, 30] },
    address: { line1: 'Private street', city: 'Cairo' },
    checkInInstructions: 'secret keypad',
  });
  expect(draft).toMatchObject({ hostId: fixtureId(1), status: 'draft', pricePerNight: 15500 });
  expect(draft.publicLocation.coordinates).not.toEqual(draft.location.coordinates);
  const mine = await request(app).get('/api/hosting/listings').set('Cookie', cookies).expect(200);
  expect(mine.body.data.some((row) => row._id === draft._id)).toBe(true);
  expect(mine.body.page).toBe(1);
  expect(mine.body.limit).toBe(20);
  expect(
    (
      await request(app)
        .get(`/api/hosting/listings/${draft._id}`)
        .set('Cookie', cookies)
        .expect(200)
    ).body.checkInInstructions,
  ).toBe('secret keypad');
  await request(app).get(`/api/listings/${draft._id}`).expect(404);
  const updated = await send('patch', `/api/listings/${draft._id}`, {
    description: 'A peaceful place',
    pricing: { cleaningFee: 1200 },
  }).expect(200);
  expect(updated.body.pricePerNight).toBe(15500);
  expect(updated.body.pricing.cleaningFee).toBe(1200);
  expect(updated.body.address.line1).toBe('Private street');
  await send('delete', `/api/listings/${draft._id}`).expect(204);
  await send('delete', `/api/listings/${draft._id}`).expect(404);
  expect((await User.findById(fixtureId(1))).roles).toEqual(['guest']);
});
it('ignores protected mass assignment but rejects unrelated/unsafe fields and conflicting prices', async () => {
  const draft = await newDraft({
    hostId: fixtureId(2),
    status: 'listed',
    ratingSummary: { avg: 5, count: 500 },
    deletedAt: now(),
    publicLocation: { type: 'Point', coordinates: [0, 0] },
    title: 'Safe',
  });
  expect(draft.hostId).toBe(fixtureId(1));
  expect(draft.status).toBe('draft');
  expect(draft.ratingSummary.count).toBe(0);
  const updated = await send('patch', `/api/listings/${draft._id}`, {
    hostId: fixtureId(2),
    status: 'listed',
    ratingSummary: { avg: 5 },
  }).expect(200);
  expect(updated.body.status).toBe('draft');
  for (const body of [
    { roles: ['admin'] },
    { title: { $ne: null } },
    { pricePerNight: 1, pricing: { pricePerNight: 2 } },
    { pricing: { total: 100 } },
    { title: 'x'.repeat(51) },
    { pricePerNight: 1.5 },
    { location: { type: 'Point', coordinates: [181, 30] } },
    { settings: { minNights: 10, maxNights: 2 } },
  ])
    await send('post', '/api/listings', body).expect(400);
  await send('patch', `/api/listings/${draft._id}`, { settings: { minNights: 100 } }).expect(400);
});
it('write/read authorization distinguishes 401, unverified 403, other-owner 403, malformed 400 and missing 404', async () => {
  const draft = await newDraft();
  for (const method of ['post', 'patch', 'delete']) {
    const path = method === 'post' ? '/api/listings' : `/api/listings/${draft._id}`;
    await request(app)[method](path).set('Origin', env.APP_URL).send({}).expect(401);
    await send(method, path, {}, unverified).expect(403);
  }
  for (const method of ['patch', 'delete']) {
    await send(method, `/api/listings/${draft._id}`, {}, other).expect(403);
    await send(method, '/api/listings/bad').expect(400);
    await send(method, `/api/listings/${fixtureId(99999)}`).expect(404);
  }
  await request(app).get(`/api/hosting/listings/${draft._id}`).set('Cookie', other).expect(403);
  await request(app).get('/api/hosting/listings').expect(401);
  await request(app).get('/api/hosting/listings').set('Cookie', unverified).expect(403);
  await request(app).get('/api/hosting/listings?limit=51').set('Cookie', cookies).expect(400);
  await send('patch', `/api/listings/${draft._id}`, { title: 'Admin correction' }, admin).expect(
    200,
  );
  await send('delete', `/api/listings/${draft._id}`, {}, admin).expect(204);
  const audit = await AuditLog.find({ targetId: draft._id }).lean();
  expect(audit.map((entry) => entry.action).sort()).toEqual(['listing.delete', 'listing.edit']);
});
it.each(['requested', 'pending_payment', 'confirmed'])(
  'blocks deletion for active %s bookings with 409',
  async (status) => {
    const draft = await newDraft();
    await Booking.create(
      bookingFixture(draft._id, status, {
        holdExpiresAt: new Date(now().getTime() + 60000),
        requestExpiresAt: new Date(now().getTime() + 60000),
      }),
    );
    expect((await send('delete', `/api/listings/${draft._id}`).expect(409)).body.code).toBe(
      'LISTING_HAS_BOOKINGS',
    );
  },
);
it('blocks currently hosting stays and preserves immutable booked terms through host edits', async () => {
  const draft = await newDraft({ title: 'Original', pricePerNight: 10000 });
  const data = bookingFixture(draft._id, 'confirmed');
  data.bookedTerms.scheduledCheckInAt = new Date('2028-05-31T12:00:00Z');
  const booking = await Booking.create(data);
  await send('patch', `/api/listings/${draft._id}`, {
    title: 'Edited',
    pricePerNight: 30000,
    settings: { cancellationPolicy: 'strict' },
  }).expect(200);
  const retained = await Booking.findById(booking._id).lean();
  expect(retained.bookedTerms.title).toBe('Booked title');
  expect(retained.policySnapshot).toBe('flexible');
  expect(retained.priceSnapshot.total).toBe(data.priceSnapshot.total);
  await send('delete', `/api/listings/${draft._id}`).expect(409);
});
it.each([
  'requested',
  'pending_payment',
  'confirmed',
  'completed',
  'cancelled_by_guest',
  'declined',
  'withdrawn',
  'expired',
])(
  'soft-deletes listing with inactive %s history, deriving deadline expiry without jobs',
  async (status) => {
    const draft = await newDraft();
    const fixture = bookingFixture(draft._id, status, {
      holdExpiresAt: now(),
      requestExpiresAt: now(),
    });
    fixture.bookedTerms.scheduledCheckOutAt = now();
    await Booking.create(fixture);
    await send('delete', `/api/listings/${draft._id}`).expect(204);
    const record = await Listing.findById(draft._id);
    expect(record.deletedAt).toEqual(now());
    expect(record.status).toBe('unlisted');
    expect(await Booking.countDocuments({ listingId: draft._id })).toBe(1);
    await request(app).get(`/api/hosting/listings/${draft._id}`).set('Cookie', cookies).expect(404);
  },
);
it('hard-deleting without history removes owned blocks/overrides; suspended edits never clear status', async () => {
  const draft = await newDraft();
  await PriceOverride.create({ listingId: draft._id, date: '2028-07-01', price: 500 });
  await ReservedNight.create({ listingId: draft._id, date: '2028-07-01', kind: 'block' });
  await Listing.updateOne({ _id: draft._id }, { status: 'suspended' });
  expect(
    (
      await send('patch', `/api/listings/${draft._id}`, {
        title: 'Changed',
        status: 'listed',
      }).expect(200)
    ).body.status,
  ).toBe('suspended');
  await send('delete', `/api/listings/${draft._id}`).expect(204);
  expect(await Listing.findById(draft._id)).toBeNull();
  expect(await PriceOverride.countDocuments({ listingId: draft._id })).toBe(0);
  expect(await ReservedNight.countDocuments({ listingId: draft._id })).toBe(0);
});
it('booking schema has required indexes, money validation and immutable complete snapshots', async () => {
  const indexes = await Booking.collection.indexes();
  for (const field of ['code', 'guestId', 'hostId', 'listingId', 'status'])
    expect(indexes.some(({ key }) => key[field])).toBe(true);
  const draft = await newDraft();
  const fixture = bookingFixture(draft._id, 'completed');
  const booking = await Booking.create(fixture);
  expect(booking.priceSnapshot.perNight).toHaveLength(2);
  await expect(
    Booking.create({
      ...fixture,
      code: 'other',
      priceSnapshot: { ...fixture.priceSnapshot, total: 1.5 },
    }),
  ).rejects.toThrow();
  await expect(
    Booking.create({ ...fixture, code: 'other', bookedTerms: undefined }),
  ).rejects.toThrow();
  await Booking.updateOne(
    { _id: booking._id },
    {
      'bookedTerms.title': 'Tampered',
      'priceSnapshot.total': 1,
      policySnapshot: 'strict',
      'priceSnapshot.perNight.0.price': 1,
      'bookedTerms.location.coordinates.0': 0,
      'bookedTerms.photos.0': 'tampered',
      'bookedTerms.address.line1': 'tampered',
      'priceSnapshot.fees.taxBps': 99,
    },
  );
  const updated = await Booking.findById(booking._id);
  expect(updated.bookedTerms.title).toBe('Booked title');
  expect(updated.priceSnapshot.total).toBe(fixture.priceSnapshot.total);
  expect(updated.policySnapshot).toBe('flexible');
  expect(updated.priceSnapshot.perNight[0].price).toBe(fixture.priceSnapshot.perNight[0].price);
  expect(updated.priceSnapshot.fees.taxBps).toBe(0);
  expect(updated.bookedTerms.location.coordinates).toEqual([31, 30]);
  expect(updated.bookedTerms.photos).toEqual([]);
  expect(updated.bookedTerms.address.line1).toBe('Private street');
  await send('patch', `/api/listings/${draft._id}`, {
    location: { type: 'Point', coordinates: [32, 30] },
  }).expect(200);
  expect((await Listing.findById(draft._id).select('+location')).location.coordinates).toEqual([
    32, 30,
  ]);
});
