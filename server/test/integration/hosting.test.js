import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { listingQuality, missingListingSteps, AMENITY_GROUPS, calculatePrice } from '@ebd/shared';
import { createApp } from '../../src/app.js';
import { createLogger } from '../../src/config/logger.js';
import { connectDatabase } from '../../src/config/database.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { User } from '../../src/models/User.js';
import { Listing } from '../../src/models/Listing.js';
import { Booking } from '../../src/models/Booking.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { Notification } from '../../src/models/BookingCommunication.js';
import { AuditLog } from '../../src/models/AuditLog.js';
import { PlatformSettings } from '../../src/models/PlatformSettings.js';
import { createSession } from '../../src/services/sessionService.js';
import { setClock, resetClock, now } from '../../src/utils/clock.js';
import { uploadsDirectory } from '../../src/providers/storage/local.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close, guest, cookies, other, admin, image;
const cookie = async (id) =>
  `ebd_at=${(await createSession(id, { ip: '127.0.0.1', userAgent: 'hosting-tests' }, env)).accessToken}`;
const send = (method, path, body = {}, session = cookies, target = app) => {
  const client = request(target);
  return client[method](`/api${path}`).set('Origin', env.APP_URL).set('Cookie', session).send(body);
};
const complete = {
  title: 'Hosting test retreat',
  description: 'A sunny and comfortable space with a quiet terrace and thoughtful details. '.repeat(
    5,
  ),
  propertyType: 'apartment',
  roomType: 'entire',
  capacity: { guests: 4, bedrooms: 2, beds: 2, bathrooms: 1 },
  address: { line1: 'Private home 11', city: 'Cairo', country: 'Egypt' },
  location: { type: 'Point', coordinates: [31, 30] },
  timezone: 'Africa/Cairo',
  amenities: Object.values(AMENITY_GROUPS).flat(),
  pricing: { pricePerNight: 9000, cleaningFee: 1000 },
  houseRules: { pets: true, smoking: false, events: false },
  safety: { smokeAlarm: true, carbonMonoxideAlarm: true, exteriorCamera: false },
  checkInInstructions: 'Private access code 1234',
};
const draft = async (body = {}) => (await send('post', '/listings', body).expect(201)).body;
const upload = (id, data = image, session = cookies, target = app) =>
  request(target)
    .post(`/api/listings/${id}/photos`)
    .set('Origin', env.APP_URL)
    .set('Cookie', session)
    .attach('photo', data, { filename: 'photo.jpg', contentType: 'image/jpeg' });
async function ready() {
  let listing = await draft(complete);
  for (let i = 0; i < 5; i++) listing = (await upload(listing._id).expect(201)).body;
  return listing;
}
beforeAll(async () => {
  close = await connectDatabase(env, logger);
  setClock(() => new Date('2028-06-01T12:00:00Z'));
  other = await cookie(fixtureId(2));
  admin = await cookie(fixtureId(3));
  image = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: '#c5ddd9' } })
    .jpeg()
    .withExif({
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '30/1 3/1 42/1',
        GPSLongitudeRef: 'E',
        GPSLongitude: '31/1 14/1 0/1',
      },
    })
    .toBuffer();
});
beforeEach(async () => {
  await PlatformSettings.deleteMany({});
  guest = await User.create({
    firstName: 'First',
    lastName: 'Host',
    email: `${new mongoose.Types.ObjectId()}@hosting.test`,
    emailVerifiedAt: now(),
  });
  cookies = await cookie(guest._id);
});
afterAll(async () => {
  vi.restoreAllMocks();
  resetClock();
  await close?.();
});
it('lists every incomplete step, publishes a never-hosted verified guest, switches mode and controls visibility', async () => {
  const blank = await draft();
  const invalid = await send('post', `/listings/${blank._id}/publication`).expect(400);
  expect(invalid.body.code).toBe('LISTING_INCOMPLETE');
  expect(invalid.body.details.map((d) => d.step)).toEqual([
    'property',
    'location',
    'capacity',
    'photos',
    'basics',
    'pricing',
    'settings',
  ]);
  const listing = await ready();
  expect(listing.quality).toEqual(listingQuality(listing));
  expect(listing.quality.score).toBe(80);
  expect(listing.missingSteps).toEqual([]);
  expect(missingListingSteps(listing)).toEqual([]);
  const published = (await send('post', `/listings/${listing._id}/publication`).expect(201)).body;
  expect(published.user.roles).toEqual(['guest', 'host']);
  expect(published.user.preferredMode).toBe('hosting');
  expect(published.listing.status).toBe('listed');
  const search = await request(app).get('/api/listings?q=Hosting%20test%20retreat').expect(200);
  expect(search.body.data.some((l) => l._id === listing._id)).toBe(true);
  const detail = (await request(app).get(`/api/listings/${listing._id}`).expect(200)).body;
  for (const key of ['location', 'calendarTokenHash', 'checkInInstructions', 'reviewFeedback'])
    expect(detail[key]).toBeUndefined();
  await send('post', `/listings/${listing._id}/publication`).expect(409);
  await send('patch', `/listings/${listing._id}`, { title: '' }).expect(400);
  await send('delete', `/listings/${listing._id}/photos/${listing.photos[0]._id}`).expect(400);
  await send('delete', `/listings/${listing._id}/publication`).expect(204);
  await request(app).get(`/api/listings/${listing._id}`).expect(404);
  await send('post', `/listings/${listing._id}/publication`).expect(201);
  await Listing.updateOne({ _id: listing._id }, { status: 'suspended' });
  await send('post', `/listings/${listing._id}/publication`).expect(409);
  await send('delete', `/listings/${listing._id}/publication`).expect(409);
});
it('one actual sharp upload pipeline strips GPS at every width; rejects oversized, spoofed, missing and unauthorized files', async () => {
  const listing = await draft();
  for (const bytes of [
    Buffer.alloc(8 * 1024 * 1024 + 1),
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
  ])
    await upload(listing._id, bytes).expect(400);
  await send('post', `/listings/${listing._id}/photos`).expect(400);
  await upload(listing._id, image, other).expect(403);
  await upload('000000000000000000000000').expect(404);
  const processed = (await upload(listing._id).expect(201)).body.photos[0];
  expect(Object.keys(processed.widths)).toEqual(['400', '800', '1600']);
  expect(processed.publicId).toBeUndefined();
  for (const [width, url] of Object.entries(processed.widths)) {
    const metadata = await sharp(
      await readFile(join(uploadsDirectory, url.replace('/uploads/', ''))),
    ).metadata();
    expect(metadata.width).toBe(Number(width));
    expect(metadata.format).toBe('webp');
    expect(metadata.exif).toBeUndefined();
  }
  const prod = createApp({
    env: {
      ...env,
      NODE_ENV: 'production',
      SMTP_HOST: 'smtp.example.test',
      SMTP_USER: 'test',
      SMTP_PASS: 'test-only',
      EMAIL_FROM: 'demo@example.test',
    },
    logger,
  });
  expect((await upload(listing._id, image, cookies, prod).expect(403)).body.code).toBe(
    'UPLOADS_DISABLED',
  );
  expect((await request(prod).get('/api/config')).body.features.uploads).toBe(false);
  await send(
    'delete',
    `/listings/${listing._id}/photos/${processed._id}`,
    {},
    cookies,
    prod,
  ).expect(204);
  expect((await send('delete', `/listings/${listing._id}/photos/bad`).expect(400)).body.code).toBe(
    'INVALID_ID',
  );
});
it('photo order/captions/cover persist, count is bounded, deletion removes only owned derivatives', async () => {
  let listing = await draft();
  for (let i = 0; i < 2; i++) listing = (await upload(listing._id).expect(201)).body;
  const photos = listing.photos.map((p) => ({ id: p._id, caption: 'Private terrace' })).reverse();
  const reordered = (await send('patch', `/listings/${listing._id}/photos`, { photos }).expect(200))
    .body;
  expect(reordered.photos[0]._id).toBe(photos[0].id);
  expect(reordered.photos[0].caption).toBe('Private terrace');
  await send('patch', `/listings/${listing._id}/photos`, { photos: [photos[0], photos[0]] }).expect(
    400,
  );
  await send('patch', `/listings/${listing._id}/photos`, { photos }, other).expect(403);
  await send('delete', `/listings/${listing._id}/photos/000000000000000000000000`).expect(404);
  const deleted = reordered.photos[0];
  await send('delete', `/listings/${listing._id}/photos/${deleted._id}`).expect(204);
  await expect(
    readFile(join(uploadsDirectory, deleted.url.replace('/uploads/', ''))),
  ).rejects.toMatchObject({ code: 'ENOENT' });
  await Listing.updateOne(
    { _id: listing._id },
    { photos: Array.from({ length: 30 }, (_, i) => ({ url: '/uploads/shared.webp', order: i })) },
  );
  await upload(listing._id).expect(400);
  const seeded = await Listing.findById(fixtureId(1001));
  const first = seeded.photos[0];
  await send('delete', `/listings/${seeded._id}/photos/${first._id}`, {}, admin).expect(204);
  await expect(
    readFile(join(uploadsDirectory, first.url.replace('/uploads/', ''))),
  ).resolves.toBeDefined();
});
it('approval toggle, review queue, reject/correct/resubmit/approve are audited and grant host only upon approval', async () => {
  const settings = (await send('get', '/admin/settings', {}, admin).expect(200)).body;
  await send(
    'patch',
    '/admin/settings',
    { ...settings, approvalRequired: true, reason: 'Review new listings' },
    admin,
  ).expect(200);
  expect((await request(app).get('/api/config')).body.approvalRequired).toBe(true);
  const listing = await ready();
  expect(
    (await send('post', `/listings/${listing._id}/publication`).expect(201)).body.listing.status,
  ).toBe('pending_review');
  expect((await User.findById(guest._id)).roles).toEqual(['guest']);
  await request(app).get(`/api/listings/${listing._id}`).expect(404);
  expect(
    (await send('get', '/admin/listing-reviews', {}, admin)).body.data.map((l) => l._id),
  ).toContain(listing._id);
  await send('post', `/admin/listing-reviews/${listing._id}/decision`, {
    decision: 'approve',
    reason: 'Good listing',
  }).expect(403);
  const rejected = (
    await send(
      'post',
      `/admin/listing-reviews/${listing._id}/decision`,
      { decision: 'reject', reason: 'Clarify the description' },
      admin,
    ).expect(200)
  ).body;
  expect(rejected.status).toBe('draft');
  expect(rejected.reviewFeedback).toBe('Clarify the description');
  expect(await Notification.countDocuments({ userId: guest._id, type: 'listing_rejected' })).toBe(
    1,
  );
  await send('patch', `/listings/${listing._id}`, { title: 'Corrected hosting retreat' }).expect(
    200,
  );
  await send('post', `/listings/${listing._id}/publication`).expect(201);
  await send(
    'post',
    `/admin/listing-reviews/${listing._id}/decision`,
    { decision: 'approve', reason: 'Description corrected' },
    admin,
  ).expect(200);
  const account = await User.findById(guest._id);
  expect(account.roles).toContain('host');
  expect(account.preferredMode).toBe('hosting');
  expect(await Notification.countDocuments({ userId: guest._id, type: 'listing_approved' })).toBe(
    1,
  );
  await request(app).get(`/api/listings/${listing._id}`).expect(200);
  await send(
    'post',
    `/admin/listing-reviews/${listing._id}/decision`,
    { decision: 'reject', reason: 'Too late' },
    admin,
  ).expect(409);
  const audit = await AuditLog.find({ targetId: listing._id }).lean();
  expect(audit.map((a) => a.action)).toEqual(
    expect.arrayContaining(['listing.publication', 'listing.reject', 'listing.approve']),
  );
  expect(JSON.stringify(audit)).not.toContain('Private home');
});
it('pending edits withdraw review; invalid/deactivated owners cannot be approved; audit failure rolls back grants', async () => {
  const settings = (await send('get', '/admin/settings', {}, admin)).body;
  await send(
    'patch',
    '/admin/settings',
    { ...settings, approvalRequired: true, reason: 'Quality review' },
    admin,
  ).expect(200);
  const listing = await ready();
  await send('post', `/listings/${listing._id}/publication`).expect(201);
  expect(
    (await send('patch', `/listings/${listing._id}`, { title: 'Revised title' }).expect(200)).body
      .status,
  ).toBe('draft');
  await send('post', `/listings/${listing._id}/publication`).expect(201);
  await User.updateOne({ _id: guest._id }, { status: 'suspended' });
  await send(
    'post',
    `/admin/listing-reviews/${listing._id}/decision`,
    { decision: 'approve', reason: 'Looks complete' },
    admin,
  ).expect(409);
  await User.updateOne({ _id: guest._id }, { status: 'active' });
  const mock = vi.spyOn(AuditLog, 'create').mockRejectedValueOnce(new Error('audit offline'));
  await send(
    'post',
    `/admin/listing-reviews/${listing._id}/decision`,
    { decision: 'approve', reason: 'Looks complete' },
    admin,
  ).expect(500);
  mock.mockRestore();
  expect((await Listing.findById(listing._id)).status).toBe('pending_review');
  expect((await User.findById(guest._id)).roles).toEqual(['guest']);
  await send(
    'post',
    '/admin/listing-reviews/000000000000000000000000/decision',
    { decision: 'approve', reason: 'Missing listing' },
    admin,
  ).expect(404);
});
it('calendar blocks affect public calendar, quote and search; range prices and unblocks work without changing snapshots or history', async () => {
  const listing = await ready();
  await send('post', `/listings/${listing._id}/publication`).expect(201);
  const body = { start: '2028-06-10', end: '2028-06-12', action: 'block' };
  await send('put', `/listings/${listing._id}/calendar`, body, other).expect(403);
  const result = (await send('put', `/listings/${listing._id}/calendar`, body).expect(200)).body;
  expect(result.nights.map((n) => n.kind)).toEqual(['block', 'block']);
  const calendar = await request(app)
    .get(`/api/listings/${listing._id}/calendar?from=${body.start}&to=${body.end}`)
    .expect(200);
  expect(calendar.body.data.every((n) => !n.available)).toBe(true);
  await request(app)
    .get(`/api/listings/${listing._id}/quote?checkIn=${body.start}&checkOut=${body.end}`)
    .expect(409);
  const search = await request(app)
    .get(`/api/listings?checkIn=${body.start}&checkOut=${body.end}&q=Hosting%20test%20retreat`)
    .expect(200);
  expect(search.body.data.map((l) => l._id)).not.toContain(listing._id);
  await send('put', `/listings/${listing._id}/calendar`, { ...body, action: 'unblock' }).expect(
    200,
  );
  await send('put', `/listings/${listing._id}/calendar`, {
    ...body,
    action: 'price',
    price: 12345,
  }).expect(200);
  const quote = (
    await request(app)
      .get(`/api/listings/${listing._id}/quote?checkIn=${body.start}&checkOut=${body.end}`)
      .expect(200)
  ).body;
  expect(quote.perNight.map((n) => n.price)).toEqual([12345, 12345]);
  await send('put', `/listings/${listing._id}/calendar`, { ...body, action: 'reset_price' }).expect(
    200,
  );
  await send('put', `/listings/${listing._id}/calendar`, {
    start: '2028-05-31',
    end: '2028-06-02',
    action: 'block',
  }).expect(400);
  await send('put', `/listings/${listing._id}/calendar`, { ...body, end: body.start }).expect(400);
  await send('put', `/listings/${listing._id}/calendar`, { ...body, action: 'price' }).expect(400);
  await ReservedNight.create({ listingId: listing._id, date: '2028-05-01', kind: 'block' });
  await send('delete', `/listings/${listing._id}`).expect(204);
  expect(await ReservedNight.countDocuments({ listingId: listing._id, date: '2028-05-01' })).toBe(
    1,
  );
});
it('booked guest names are owner-only; active holds conflict, expired holds reclaimed, iCal stable all-day intervals and token rotation stay private', async () => {
  const listing = await ready();
  await send('get', '/hosting/calendar?start=2028-06-01&end=2028-07-01').expect(403);
  await send('post', `/listings/${listing._id}/publication`).expect(201);
  const booking = await Booking.create({
    code: `TEST-${listing._id}`,
    listingId: listing._id,
    guestId: fixtureId(1),
    hostId: guest._id,
    type: 'instant',
    status: 'confirmed',
    checkIn: '2028-06-10',
    checkOut: '2028-06-12',
    nights: 2,
    guests: { adults: 1 },
    priceSnapshot: {
      ...calculatePrice({
        checkIn: '2028-06-10',
        checkOut: '2028-06-12',
        pricing: listing.pricing,
      }),
      currency: 'USD',
    },
    policySnapshot: 'flexible',
    bookedTerms: {
      title: 'Private booking',
      timezone: 'Africa/Cairo',
      scheduledCheckInAt: new Date('2028-06-10'),
      scheduledCheckOutAt: new Date('2028-06-12'),
    },
  });
  await ReservedNight.insertMany([
    { listingId: listing._id, date: '2028-06-10', kind: 'booking', bookingId: booking._id },
    { listingId: listing._id, date: '2028-06-11', kind: 'booking', bookingId: booking._id },
    { listingId: listing._id, date: '2028-06-12', kind: 'hold', expiresAt: new Date('2028-06-02') },
    { listingId: listing._id, date: '2028-06-13', kind: 'hold', expiresAt: new Date('2028-05-31') },
  ]);
  const range = { start: '2028-06-10', end: '2028-06-14' };
  const cal = (
    await send(
      'get',
      `/hosting/listings/${listing._id}/calendar?${new URLSearchParams(range)}`,
    ).expect(200)
  ).body;
  expect(cal.nights[0].guestName).toBe('Nour');
  expect(cal.nights[0].readOnly).toBe(true);
  await send('put', `/listings/${listing._id}/calendar`, { ...range, action: 'block' }).expect(409);
  await send('put', `/listings/${listing._id}/calendar`, {
    start: '2028-06-13',
    end: '2028-06-14',
    action: 'block',
  }).expect(200);
  await send('post', `/listings/${listing._id}/calendar-token`, {}, other).expect(403);
  const generated = (await send('post', `/listings/${listing._id}/calendar-token`).expect(201)).body
    .url;
  const path = new URL(generated).pathname + new URL(generated).search;
  const feed = await request(app).get(path).expect(200);
  expect(feed.headers['content-type']).toContain('text/calendar');
  expect(feed.headers['cache-control']).toBe('no-store');
  expect(feed.text).toContain('DTSTART;VALUE=DATE:20280610\r\nDTEND;VALUE=DATE:20280611');
  expect(feed.text).toContain('DTSTART;VALUE=DATE:20280611\r\nDTEND;VALUE=DATE:20280612');
  expect(feed.text).not.toContain('DTSTART;VALUE=DATE:20280612');
  for (const secret of ['Nour', 'Private', '1234', 'latitude', 'longitude', String(booking._id)])
    expect(feed.text).not.toContain(secret);
  expect((await request(app).get(path)).text).toBe(feed.text);
  const stored = await Listing.findById(listing._id).select('+calendarTokenHash');
  expect(stored.calendarTokenHash).not.toBe(new URL(generated).searchParams.get('token'));
  await request(app).get(`/api/listings/${listing._id}/calendar.ics`).expect(400);
  await request(app)
    .get(`/api/listings/${listing._id}/calendar.ics?token=${'a'.repeat(64)}`)
    .expect(404);
  const next = (await send('post', `/listings/${listing._id}/calendar-token`).expect(201)).body.url;
  await request(app).get(path).expect(404);
  await request(app)
    .get(new URL(next).pathname + new URL(next).search)
    .expect(200);
  await User.updateOne({ _id: guest._id }, { $addToSet: { roles: 'host' } });
  expect(
    (await send('get', `/hosting/calendar?${new URLSearchParams(range)}`).expect(200)).body.total,
  ).toBe(1);
  expect(
    (await send('get', `/hosting/calendar?${new URLSearchParams(range)}&page=2`).expect(200)).body
      .data,
  ).toEqual([]);
});
it('geocoding has a zero-key manual fallback and validates inputs before querying providers', async () => {
  expect((await send('get', '/geocode?q=Cairo').expect(503)).body.code).toBe('GEOCODING_DISABLED');
  await send('get', '/geocode?q=x').expect(400);
  await send('get', '/geocode?q[$ne]=x').expect(400);
});

it('blank optional weekend price clears the override without failing draft autosave', async () => {
  const listing = await draft({
    title: 'Optional weekend rate',
    pricing: { pricePerNight: 8550, weekendPrice: 12000 },
  });
  const updated = (
    await send('patch', `/listings/${listing._id}`, {
      pricing: {
        pricePerNight: 8550,
        weekendPrice: null,
        cleaningFee: 0,
        weeklyDiscountBps: 0,
        monthlyDiscountBps: 0,
      },
    }).expect(200)
  ).body;
  expect(updated.pricing.pricePerNight).toBe(8550);
  expect(updated.pricing.weekendPrice).toBeUndefined();
  expect((await Listing.findById(listing._id)).pricing.weekendPrice).toBeUndefined();
  const free = (
    await send('patch', `/listings/${listing._id}`, { pricing: { weekendPrice: 0 } }).expect(200)
  ).body;
  expect(free.pricing.weekendPrice).toBe(0);
});
