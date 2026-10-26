import { beforeAll, beforeEach, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { calculatePrice } from '@ebd/shared';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { testEnv } from '../helpers.js';
import { Listing } from '../../src/models/Listing.js';
import { User } from '../../src/models/User.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { PriceOverride } from '../../src/models/PriceOverride.js';
import { ListingView, ListingStatsDaily } from '../../src/models/ListingView.js';
import { fixtureId } from '../../seed/fixtures.js';
import { setClock, resetClock } from '../../src/utils/clock.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
const id = fixtureId(1001),
  path = `/api/listings/${id}`;
const trip = {
  checkIn: '2026-11-01',
  checkOut: '2026-11-04',
  adults: 1,
  children: 0,
  infants: 0,
  pets: 0,
};
let close, original;
beforeAll(async () => {
  setClock(() => new Date('2026-10-24T12:00:00Z'));
  close = await connectDatabase(env, logger);
  original = await Listing.findById(id).lean();
});
beforeEach(async () => {
  setClock(() => new Date('2026-10-24T12:00:00Z'));
  await Listing.updateOne(
    { _id: id },
    {
      $set: {
        settings: original.settings,
        houseRules: original.houseRules,
        pricing: original.pricing,
        status: 'listed',
      },
    },
  );
  await ReservedNight.deleteMany({ listingId: id });
  await PriceOverride.deleteMany({ listingId: id });
});
afterAll(async () => {
  resetClock();
  await close?.();
});
const quote = (values = trip) => request(app).get(`${path}/quote`).query(values);
const search = (values = {}) =>
  request(app)
    .get('/api/listings')
    .query({ limit: 50, ...values });
it('excludes overlapping booked/blocked/live-held nights, allows back-to-back checkout, derives expiry on read', async () => {
  for (const kind of ['booking', 'block', 'hold']) {
    await ReservedNight.create({
      listingId: id,
      date: '2026-11-03',
      kind,
      expiresAt: new Date('2026-10-25T12:00:00Z'),
    });
    expect((await quote().expect(409)).body.code).toBe('DATES_UNAVAILABLE');
    expect((await search(trip).expect(200)).body.data.some((l) => l._id === id)).toBe(false);
    await quote({ ...trip, checkOut: '2026-11-03' }).expect(200);
    const calendar = (
      await request(app).get(`${path}/calendar?from=2026-11-02&to=2026-11-05`).expect(200)
    ).body;
    expect(calendar.data.map((d) => d.available)).toEqual([true, false, true]);
    await ReservedNight.deleteMany({ listingId: id });
  }
  await ReservedNight.create({
    listingId: id,
    date: '2026-11-02',
    kind: 'hold',
    expiresAt: new Date('2026-10-24T12:00:00Z'),
  });
  await quote().expect(200);
  expect(await ReservedNight.countDocuments({ listingId: id })).toBe(1);
});
it('has every typed quote error, including listing-local advance notice and window boundaries', async () => {
  for (const [patch, values, code] of [
    [{}, { ...trip, adults: 16 }, 'CAPACITY_EXCEEDED'],
    [{ 'houseRules.pets': false }, { ...trip, pets: 1 }, 'PETS_NOT_ALLOWED'],
    [{ 'settings.minNights': 4 }, trip, 'MIN_NIGHTS'],
    [{ 'settings.minNights': 1, 'settings.maxNights': 2 }, trip, 'MAX_NIGHTS'],
    [
      { 'settings.maxNights': 90, 'settings.advanceNoticeDays': 7 },
      { ...trip, checkIn: '2026-10-30', checkOut: '2026-11-01' },
      'ADVANCE_NOTICE',
    ],
    [
      { 'settings.bookingWindowMonths': 3 },
      { ...trip, checkIn: '2027-01-25', checkOut: '2027-01-26' },
      'OUTSIDE_BOOKING_WINDOW',
    ],
  ]) {
    await Listing.updateOne({ _id: id }, { $set: patch });
    expect((await quote(values).expect(400)).body.code).toBe(code);
    expect((await search(values).expect(200)).body.data.some((l) => l._id === id)).toBe(false);
  }
  await quote({ ...trip, checkIn: '2027-01-24', checkOut: '2027-01-25' }).expect(200);
  setClock(() => new Date('2026-10-24T23:30:00Z'));
  await Listing.updateOne({ _id: id }, { $set: { 'settings.advanceNoticeDays': 0 } });
  expect(
    (await quote({ ...trip, checkIn: '2026-10-24', checkOut: '2026-10-25' }).expect(400)).body.code,
  ).toBe('ADVANCE_NOTICE');
});
it('filters guests, pets, property, room, amenities, features and bedrooms on the server', async () => {
  const cases = [
    { adults: 3, children: 2 },
    { pets: 1 },
    { propertyType: 'villa' },
    { roomType: 'private' },
    { amenities: 'wifi,pool' },
    { instantBook: 'true' },
    { superhost: 'true' },
    { bedrooms: 3, beds: 4, bathrooms: 2 },
  ];
  for (const input of cases) {
    const result = (await search(input).expect(200)).body;
    for (const l of result.data) {
      if (input.adults) expect(l.capacity.guests).toBeGreaterThanOrEqual(5);
      if (input.pets) expect(l.houseRules.pets).toBe(true);
      if (input.propertyType) expect(l.propertyType).toBe(input.propertyType);
      if (input.roomType) expect(l.roomType).toBe(input.roomType);
      if (input.amenities) expect(l.amenities).toEqual(expect.arrayContaining(['wifi', 'pool']));
      if (input.instantBook) expect(l.settings.instantBook).toBe(true);
      if (input.superhost) expect((await User.findById(l.hostId)).hostStats.superhost).toBe(true);
      if (input.bedrooms) {
        expect(l.capacity.bedrooms).toBeGreaterThanOrEqual(3);
        expect(l.capacity.beds).toBeGreaterThanOrEqual(4);
        expect(l.capacity.bathrooms).toBeGreaterThanOrEqual(2);
      }
    }
  }
  const infants = (await search({ adults: 1, infants: 5 }).expect(200)).body;
  expect(infants.total).toBe(52);
});
it('uses indexed public coordinates for bounding boxes and keeps exact location/private identity off every response', async () => {
  const [lng, lat] = original.publicLocation.coordinates;
  const box = [lng - 0.001, lat - 0.001, lng + 0.001, lat + 0.001];
  const result = (await search({ bbox: box.join(',') }).expect(200)).body;
  expect(result.data.some((l) => l._id === id)).toBe(true);
  for (const l of result.data) {
    expect(l.publicLocation.coordinates[0]).toBeGreaterThanOrEqual(box[0]);
    expect(l.publicLocation.coordinates[1]).toBeLessThanOrEqual(box[3]);
  }
  for (const endpoint of [
    path,
    `${path}/calendar?from=2026-11-01&to=2026-11-04`,
    `${path}/quote?checkIn=2026-11-01&checkOut=2026-11-04`,
  ]) {
    const { body } = await request(app).get(endpoint).expect(200);
    if (body.ratingSummary?.categories) {
      // The public location score is distinct from the private GeoJSON location.
      expect(body.ratingSummary.categories.location).toBeGreaterThanOrEqual(0);
      expect(body.ratingSummary.categories.location).toBeLessThanOrEqual(5);
      delete body.ratingSummary.categories.location;
    }
    const text = JSON.stringify(body);
    for (const privateField of [
      '"location"',
      '"line1"',
      '"email"',
      '"visitorHash"',
      '"publicId"',
      '"checkInInstructions"',
    ])
      expect(text).not.toContain(privateField);
  }
  const plan = await Listing.find({
    publicLocation: mongoose.trusted({
      $geoWithin: {
        $geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [box[0], box[1]],
              [box[2], box[1]],
              [box[2], box[3]],
              [box[0], box[3]],
              [box[0], box[1]],
            ],
          ],
        },
      },
    }),
  }).explain('queryPlanner');
  expect(JSON.stringify(plan)).toContain('publicLocation_2dsphere');
});
it('returns shared integer-cent pricing and filters/sorts by discounted accommodation per night', async () => {
  await PriceOverride.create({ listingId: id, date: trip.checkIn, price: 12345 });
  const expected = calculatePrice({
    ...trip,
    pricing: original.pricing,
    overrides: { [trip.checkIn]: 12345 },
    fees: {
      guestBps: env.SERVICE_FEE_GUEST_BPS,
      hostBps: env.SERVICE_FEE_HOST_BPS,
      taxBps: env.TAX_BPS,
    },
  });
  expect((await quote().expect(200)).body).toEqual(expected);
  const list = (await search({ ...trip, sort: 'price_asc' }).expect(200)).body.data;
  const prices = list.map((l) => l.quote.discounted / l.quote.nights);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
  const filtered = (await search({ ...trip, minPrice: 5000, maxPrice: 9000 }).expect(200)).body
    .data;
  for (const l of filtered) {
    expect(l.quote.discounted / l.quote.nights).toBeGreaterThanOrEqual(5000);
    expect(l.quote.discounted / l.quote.nights).toBeLessThanOrEqual(9000);
  }
  for (const sort of ['price_desc', 'rating', 'newest', 'recommended'])
    await search({ sort }).expect(200);
});
it('returns distinct destination suggestions only for visible listed places', async () => {
  const destinations = (await request(app).get('/api/listings/destinations?q=ber').expect(200)).body
    .data;
  expect(destinations).toEqual(['Berlin']);
  await Listing.updateMany({ 'address.city': 'Berlin' }, { $set: { status: 'unlisted' } });
  expect(
    (await request(app).get('/api/listings/destinations?q=ber').expect(200)).body.data,
  ).toEqual([]);
  await Listing.updateMany({ 'address.city': 'Berlin' }, { $set: { status: 'listed' } });
});
it('rejects malformed and unbounded ranges, false booleans stay false, and partial dates fail', async () => {
  for (const input of [
    { checkIn: '2026-11-01' },
    { checkIn: '2026-11-04', checkOut: '2026-11-01' },
    { checkIn: '2026-11-01', checkOut: '2028-01-01' },
    { bbox: '2,1,0,2' },
    { bbox: 'a,b,c,d' },
    { amenities: 'unknown' },
    { instantBook: 'yes' },
    { minPrice: 2, maxPrice: 1 },
    { adults: 0 },
    { pets: 6 },
    { infants: 6 },
    { checkIn: '2026-02-30' },
  ])
    await search(input).expect(400);
  const result = (await search({ instantBook: 'false' }).expect(200)).body;
  expect(result.data.every((l) => !l.settings.instantBook)).toBe(true);
  await request(app).get(`${path}/calendar?from=2026-11-01&to=2028-01-01`).expect(400);
  await request(app).get('/api/listings/abc/quote').query(trip).expect(400);
  await request(app)
    .get(`/api/listings/${fixtureId(9999)}/quote`)
    .query(trip)
    .expect(404);
});
it('deduplicates anonymous daily views atomically, expires hashes in three days and preserves daily totals', async () => {
  await ListingView.deleteMany({});
  await ListingStatsDaily.deleteMany({});
  const first = await request(app).get(path).expect(200);
  const cookie = first.headers['set-cookie'][0].split(';')[0];
  expect(cookie).toMatch(/^ebd_visitor=/);
  expect(first.headers['set-cookie'][0]).toContain('HttpOnly');
  await Promise.all(
    Array.from({ length: 5 }, () => request(app).get(path).set('Cookie', cookie).expect(200)),
  );
  expect((await ListingStatsDaily.findOne({ listingId: id })).views).toBe(1);
  await request(app).get(path).expect(200);
  expect((await ListingStatsDaily.findOne({ listingId: id })).views).toBe(2);
  setClock(() => new Date('2026-10-25T12:00:00Z'));
  await request(app).get(path).set('Cookie', cookie).expect(200);
  expect(await ListingStatsDaily.countDocuments({ listingId: id })).toBe(2);
  const view = await ListingView.findOne({ date: '2026-10-24' }).lean();
  expect(view.expiresAt.toISOString()).toBe('2026-10-27T12:00:00.000Z');
  expect(view.visitorHash).not.toContain(cookie.split('=')[1]);
  expect((await ListingView.collection.indexes()).some((i) => i.expireAfterSeconds === 0)).toBe(
    true,
  );
  expect(
    (await ListingStatsDaily.collection.indexes()).some((i) => i.expireAfterSeconds !== undefined),
  ).toBe(false);
});
it('performs 50 sequential seeded dated searches with p95 at most 300 ms', async () => {
  const timings = [];
  for (let index = 0; index < 50; index++) {
    const start = performance.now();
    await search(trip).expect(200);
    timings.push(performance.now() - start);
  }
  timings.sort((a, b) => a - b);
  const p95 = timings[Math.ceil(0.95 * timings.length) - 1];
  console.info(`PHASE 3 SEARCH PERF: n=50 p95=${p95.toFixed(2)}ms`);
  writeFileSync(
    '/tmp/ebd-phase3-search-perf.json',
    JSON.stringify({ searches: 50, p95Ms: p95, limitMs: 300 }),
  );
  expect(p95).toBeLessThanOrEqual(300);
});
