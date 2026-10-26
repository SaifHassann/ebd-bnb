import { beforeAll, afterAll, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import bcrypt from 'bcryptjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { testEnv } from '../helpers.js';
import { User } from '../../src/models/User.js';
import { Listing } from '../../src/models/Listing.js';
import { PriceOverride } from '../../src/models/PriceOverride.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { seedDatabase } from '../../src/services/seedService.js';
import { promoteAdmin } from '../../src/services/adminService.js';
import { buildFixtures, demoAccounts, fixtureId } from '../../seed/fixtures.js';
import { setClock, resetClock } from '../../src/utils/clock.js';

const env = testEnv();
const logger = createLogger(env);
const app = createApp({ env, logger });
let close;
beforeAll(async () => {
  setClock(() => new Date('2026-10-22T12:00:00Z'));
  close = await connectDatabase(env, logger);
});
afterAll(async () => {
  resetClock();
  await close?.();
});

it('auto-seeds exactly 45 Egyptian + 8 Berlin listings, demo host owns six and the lab titles exist', async () => {
  expect(await Listing.countDocuments()).toBe(53);
  expect(await Listing.countDocuments({ status: 'listed' })).toBe(52);
  expect(await Listing.countDocuments({ status: 'pending_review' })).toBe(1);
  expect(await Listing.countDocuments({ 'address.country': 'Egypt' })).toBe(45);
  expect(await Listing.countDocuments({ 'address.country': 'Germany' })).toBe(8);
  expect(await Listing.countDocuments({ hostId: fixtureId(2) })).toBe(6);
  expect(await User.countDocuments()).toBe(46);
  for (const title of ['Nile View Apartment', 'Beach House', 'Desert Eco-Lodge'])
    expect(await Listing.exists({ title, hostId: fixtureId(2) })).toBeTruthy();
  for (const { email, password } of demoAccounts) {
    const user = await User.findOne({ email }).select('+passwordHash');
    expect(await bcrypt.compare(password, user.passwordHash)).toBe(true);
    expect(bcrypt.getRounds(user.passwordHash)).toBe(12);
    expect(user.emailVerifiedAt.toISOString()).toBe('2026-10-22T12:00:00.000Z');
    expect(user.toJSON()).not.toHaveProperty('passwordHash');
  }
  expect((await User.findOne({ email: demoAccounts[2].email })).roles).toContain('admin');
  expect(await PriceOverride.findOne().lean()).toMatchObject({ date: '2026-11-05', price: 8000 });
  expect(await ReservedNight.findOne().lean()).toMatchObject({ date: '2026-11-12', kind: 'block' });
});
it('has deterministic content and explicit clock-relative dates across repeat seeds', async () => {
  const instant = new Date('2026-10-22T12:00:00Z');
  expect(buildFixtures(instant, 'secret')).toEqual(buildFixtures(instant, 'secret'));
  const before = await Listing.find().sort({ _id: 1 }).lean();
  await seedDatabase({ privacySecret: env.LOCATION_PRIVACY_SECRET });
  const after = await Listing.find().sort({ _id: 1 }).lean();
  // Mongo subdocument IDs are implementation-generated; listing IDs/content are stable.
  const content = (rows) =>
    rows.map(({ _id, title, hostId, pricing, publicLocation, photos }) => ({
      _id,
      title,
      hostId,
      pricing,
      publicLocation,
      photos,
    }));
  expect(content(after)).toEqual(content(before));
  expect(await User.countDocuments()).toBe(45);
});
it('serves reviewed seed photographs locally with responsive widths and public attribution', async () => {
  const listings = await Listing.find().lean();
  for (const listing of listings) {
    expect(listing.photos.length).toBeGreaterThanOrEqual(6);
    expect(listing.photos.length).toBeLessThanOrEqual(10);
    expect(new Set(listing.photos.map(({ url }) => url)).size).toBe(listing.photos.length);
    for (const photo of listing.photos) {
      expect(photo.url).toMatch(/^\/uploads\/seed-v1-[a-f0-9]+\/\d+\.webp$/);
      expect(photo.caption).toBeTruthy();
      expect(Object.keys(photo.widths)).toContain('400');
      expect(Object.keys(photo.widths)).toContain('800');
    }
  }
  const photo = listings[0].photos[0];
  for (const [width, url] of Object.entries(photo.widths)) {
    const response = await request(app)
      .get(url)
      .expect(200)
      .expect('Content-Type', /image\/webp/);
    const metadata = await sharp(response.body).metadata();
    expect(metadata.width).toBe(Number(width));
    expect(metadata.exif).toBeUndefined();
  }
  const credits = await request(app).get('/photo-credits').expect(200);
  expect(credits.text).toContain('Openverse');
  expect(credits.text).toContain('creativecommons.org');
});
it('lists with defaults, bounded pagination, stable pages and text/category filters', async () => {
  const first = (await request(app).get('/api/listings').expect(200)).body;
  expect(Object.keys(first).sort()).toEqual(['data', 'limit', 'page', 'total']);
  expect(first).toMatchObject({ page: 1, limit: 20, total: 52 });
  expect(first.data).toHaveLength(20);
  const second = (await request(app).get('/api/listings?page=2&limit=20').expect(200)).body;
  expect(second.data.some(({ _id }) => first.data.some((row) => row._id === _id))).toBe(false);
  expect((await request(app).get('/api/listings?page=99').expect(200)).body.data).toEqual([]);
  const filtered = (
    await request(app)
      .get('/api/listings')
      .query({ q: 'Berlin', category: 'City', limit: 50 })
      .expect(200)
  ).body;
  expect(filtered.total).toBe(8);
  expect(filtered.data.every((row) => row.address.city === 'Berlin')).toBe(true);
  expect((await request(app).get('/api/listings?q=nonexistentword').expect(200)).body.total).toBe(
    0,
  );
});
it.each([
  'limit=51',
  'page=0',
  'page=1.5',
  'category=invalid',
  'q[$ne]=x',
  'roles=admin',
  'q=a&q=b',
  'limit=',
  `q=${'x'.repeat(101)}`,
])('rejects invalid or operator-shaped query %s', async (query) => {
  expect((await request(app).get(`/api/listings?${query}`).expect(400)).body.code).toBe(
    'VALIDATION_ERROR',
  );
});
it('returns one listing, 400 for malformed IDs, 404 for missing IDs and rejects detail query input', async () => {
  const listing = (
    await request(app)
      .get(`/api/listings/${fixtureId(1001)}`)
      .expect(200)
  ).body;
  expect(listing).toMatchObject({ title: 'Nile View Apartment', pricePerNight: 4500 });
  expect(listing.pricePerNight).toBe(listing.pricing.pricePerNight);
  expect((await request(app).get('/api/listings/abc').expect(400)).body).toEqual({
    code: 'INVALID_ID',
    error: 'Expected a valid ObjectId',
  });
  expect(
    (
      await request(app)
        .get(`/api/listings/${fixtureId(9999)}`)
        .expect(404)
    ).body.code,
  ).toBe('LISTING_NOT_FOUND');
  await request(app)
    .get(`/api/listings/${fixtureId(1001)}?private=true`)
    .expect(400);
});
it('public lean list/detail responses exclude private fields, exact address, secrets and storage IDs', async () => {
  const document = await Listing.findById(fixtureId(1001))
    .select('+location +checkInInstructions')
    .lean();
  expect(document.location).toBeDefined();
  expect(document.checkInInstructions).toBeDefined();
  for (const url of ['/api/listings?limit=50', `/api/listings/${fixtureId(1001)}`]) {
    const result = (await request(app).get(url).expect(200)).body;
    const rows = result.data ?? [result];
    for (const row of rows) {
      for (const key of [
        'location',
        'checkInInstructions',
        'suspendedReason',
        'deletedAt',
        'passwordHash',
        'email',
      ])
        expect(row).not.toHaveProperty(key);
      expect(row.address).not.toHaveProperty('line1');
      expect(row.address).not.toHaveProperty('postalCode');
      expect(row.photos.every((photo) => !('publicId' in photo))).toBe(true);
    }
    expect(JSON.stringify(result)).not.toContain(document.checkInInstructions);
  }
});
it('hides nonpublic listings and inactive hosts without destroying their records', async () => {
  const id = fixtureId(1001);
  for (const status of ['draft', 'unlisted', 'suspended']) {
    await Listing.updateOne({ _id: id }, { status });
    await request(app).get(`/api/listings/${id}`).expect(404);
    expect((await request(app).get('/api/listings').expect(200)).body.total).toBe(51);
  }
  await Listing.updateOne({ _id: id }, { status: 'listed', deletedAt: new Date() });
  await request(app).get(`/api/listings/${id}`).expect(404);
  await Listing.updateOne({ _id: id }, { $unset: { deletedAt: 1 } });
  await User.updateOne({ _id: fixtureId(2) }, { status: 'suspended' });
  await request(app).get(`/api/listings/${id}`).expect(404);
  expect((await request(app).get('/api/listings').expect(200)).body.total).toBe(46);
  await User.updateOne({ _id: fixtureId(2) }, { status: 'active' });
});
it('builds required indexes and enforces unique inventory, override, email and sparse Google identities', async () => {
  const listingIndexes = await Listing.collection.indexes();
  for (const field of [
    'hostId',
    'status',
    'publicLocation',
    'pricing.pricePerNight',
    'ratingSummary.avg',
  ])
    expect(listingIndexes.some(({ key }) => field in key)).toBe(true);
  expect(listingIndexes.find(({ weights }) => weights)?.weights).toEqual({
    title: 1,
    'address.city': 1,
    'address.region': 1,
    'address.country': 1,
  });
  const userIndexes = await User.collection.indexes();
  expect(userIndexes.find(({ key }) => key.googleId)).toMatchObject({ unique: true, sparse: true });
  const nights = await ReservedNight.collection.indexes();
  expect(nights.find(({ key }) => key.expiresAt)).not.toHaveProperty('expireAfterSeconds');
  expect(nights.some(({ key }) => key.bookingId)).toBe(true);
  for (const Model of [PriceOverride, ReservedNight]) {
    const record = await Model.findOne().lean();
    delete record._id;
    await expect(Model.create(record)).rejects.toMatchObject({ code: 11000 });
  }
  await expect(
    User.create({ firstName: 'Duplicate', lastName: 'User', email: demoAccounts[0].email }),
  ).rejects.toMatchObject({ code: 11000 });
  await expect(
    PriceOverride.create({ listingId: fixtureId(1001), date: '2026-02-30', price: 1 }),
  ).rejects.toThrow();
  await expect(
    PriceOverride.create({ listingId: fixtureId(1001), date: '2026-12-01', price: 1.2 }),
  ).rejects.toThrow();
});
it('uses an allowlisted User toJSON even with selected security fields', () => {
  const user = new User({
    firstName: 'Safe',
    lastName: 'User',
    email: 'safe@example.test',
    passwordHash: 'secret',
    googleId: 'secret',
    twoFactor: { secretEnc: 'secret', backupCodeHashes: ['secret'] },
    lockUntil: new Date(),
    failedLogins: 4,
  });
  expect(JSON.stringify(user)).not.toContain('secret');
  expect(user.toJSON()).not.toHaveProperty('failedLogins');
});
it('promotes an existing active user idempotently and validates missing/invalid users', async () => {
  for (let index = 0; index < 2; index++)
    expect(
      (await promoteAdmin('GUEST@EBDBNB.TEST')).roles.filter((role) => role === 'admin'),
    ).toHaveLength(1);
  await expect(promoteAdmin('invalid')).rejects.toMatchObject({ status: 400 });
  await expect(promoteAdmin('missing@example.test')).rejects.toMatchObject({ status: 404 });
});
it('root seed/make-admin commands work against an explicitly selected disposable DB', async () => {
  const command = fileURLToPath(new URL('../../../scripts/database-command.js', import.meta.url));
  const childEnv = Object.fromEntries(
    Object.entries({ ...process.env, ...env, MONGODB_URI: mongoose.connection.client.s.url })
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, String(value)]),
  );
  const run = promisify(execFile);
  const seeded = await run(process.execPath, [command, 'seed'], { env: childEnv });
  expect(seeded.stdout).toContain('Seeded 46 users and 53 listings');
  const promoted = await run(process.execPath, [command, 'make-admin', 'guest@ebdbnb.test'], {
    env: childEnv,
  });
  expect(promoted.stdout).toContain('Admin role granted');
  expect((await User.findOne({ email: 'guest@ebdbnb.test' })).roles).toContain('admin');
  await expect(
    run(process.execPath, [command, 'seed'], { env: { ...childEnv, MONGODB_URI: '' } }),
  ).rejects.toMatchObject({ stderr: expect.stringContaining('MONGODB_URI is required') });
});
it('returns a correct empty collection after clearing business data', async () => {
  await Listing.deleteMany({});
  expect((await request(app).get('/api/listings').expect(200)).body).toEqual({
    data: [],
    page: 1,
    limit: 20,
    total: 0,
  });
});
