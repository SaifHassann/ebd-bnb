import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import { readFile } from 'node:fs/promises';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { createSession } from '../../src/services/sessionService.js';
import { Wishlist } from '../../src/models/Wishlist.js';
import { Listing } from '../../src/models/Listing.js';
import { User } from '../../src/models/User.js';
import { fixtureId } from '../../seed/fixtures.js';
import { testEnv, productionSource } from '../helpers.js';
import { setClock, resetClock } from '../../src/utils/clock.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close, cookies;
const listingId = fixtureId(1001);
function send(method, path, body = {}, who = 'guest') {
  const client = request(app);
  return client[method](`/api${path}`)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookies[who] ?? '')
    .send(body);
}
beforeAll(async () => {
  setClock(() => new Date('2028-06-01T12:00:00Z'));
  close = await connectDatabase(env, logger);
  cookies = {};
  const pending = await User.create({
    firstName: 'Pending',
    lastName: 'Guest',
    email: 'pending@community.test',
  });
  for (const [who, id] of [
    ['guest', fixtureId(1)],
    ['host', fixtureId(2)],
    ['admin', fixtureId(3)],
    ['pending', pending._id],
  ])
    cookies[who] = `ebd_at=${(await createSession(id, {}, env)).accessToken}`;
});
afterAll(async () => {
  resetClock();
  await close?.();
});
it('wishlists are private to their owner, including against admins, and allow unverified guests', async () => {
  const list = (await send('post', '/wishlists', { name: 'Next adventure' }, 'pending').expect(201))
    .body;
  expect(list.count).toBe(0);
  for (const who of ['visitor', 'guest', 'host', 'admin'])
    for (const [method, path, body] of [
      ['get', `/wishlists/${list._id}`, {}],
      ['patch', `/wishlists/${list._id}`, { name: 'Other name' }],
      ['delete', `/wishlists/${list._id}`, {}],
      ['put', `/wishlists/${list._id}/listings/${listingId}`, {}],
      ['delete', `/wishlists/${list._id}/listings/${listingId}`, {}],
    ])
      await send(method, path, body, who).expect(who === 'visitor' ? 401 : 403);
  const path = `/wishlists/${list._id}/listings/${listingId}`;
  await Promise.all([
    send('put', path, {}, 'pending').expect(200),
    send('put', path, {}, 'pending').expect(200),
  ]);
  expect((await Wishlist.findById(list._id)).listingIds).toHaveLength(1);
  const own = (await send('get', `/wishlists/${list._id}`, {}, 'pending').expect(200)).body;
  expect(own.data[0]._id).toBe(listingId);
  expect(own.wishlist.cover.url).toContain('/uploads/seed-');
  expect(JSON.stringify(own)).not.toContain('checkInInstructions');
  expect(own.data[0].location).toBeUndefined();
  await send('patch', `/wishlists/${list._id}`, { name: 'Quiet weekends' }, 'pending').expect(200);
  expect((await send('get', '/wishlists', {}, 'pending').expect(200)).body.data[0].name).toBe(
    'Quiet weekends',
  );
  await Listing.updateOne({ _id: listingId }, { $set: { status: 'unlisted' } });
  const hidden = (await send('get', `/wishlists/${list._id}`, {}, 'pending').expect(200)).body;
  expect(hidden.data).toEqual([]);
  expect(hidden.unavailableCount).toBe(1);
  expect(hidden.wishlist.cover).toBeNull();
  await send('put', path, {}, 'pending').expect(404);
  await send('delete', path, {}, 'pending').expect(204);
  await send('delete', path, {}, 'pending').expect(204);
  await Listing.updateOne({ _id: listingId }, { $set: { status: 'listed' } });
  await send('delete', `/wishlists/${list._id}`, {}, 'pending').expect(204);
  await send('get', `/wishlists/${list._id}`, {}, 'pending').expect(404);
});
it('wishlist validation, pagination and protected fields reject malformed or injected input', async () => {
  await send('post', '/wishlists', { name: ' ' }).expect(400);
  await send('post', '/wishlists', { name: 'Private', userId: fixtureId(2) }).expect(400);
  await send('get', '/wishlists/bad').expect(400);
  await send('get', '/wishlists?limit=51').expect(400);
  await send('get', '/wishlists?userId[$ne]=x').expect(400);
  await send('get', '/wishlists', {}, 'visitor').expect(401);
  const before = await Wishlist.countDocuments({ userId: fixtureId(1) });
  await send('post', '/wishlists', { name: 'One' }).expect(201);
  await send('post', '/wishlists', { name: 'Two' }).expect(201);
  const page = (await send('get', '/wishlists?limit=1&page=2').expect(200)).body;
  expect(page).toMatchObject({ page: 2, limit: 1, total: before + 2 });
  expect(page.data).toHaveLength(1);
});
it('public profiles and active listings are allowlisted; personal updates remain self-only', async () => {
  const input = {
    firstName: 'Nour',
    lastName: 'Adel',
    bio: 'I love discovering small neighbourhood cafés.',
    languages: ['Arabic', 'English'],
    homeCity: 'Cairo',
  };
  expect((await send('patch', '/users/me', input).expect(200)).body.user).toMatchObject(input);
  await send('patch', '/users/me', { roles: ['admin'], email: 'other@example.test' }).expect(400);
  await send('patch', '/users/me', { bio: 'x'.repeat(501) }).expect(400);
  await send('patch', '/users/me', { languages: ['English', 'english'] }).expect(400);
  await send('patch', '/users/me', {}).expect(400);
  await send('patch', '/users/me', { homeCity: 'Berlin' }, 'visitor').expect(401);
  await send('patch', '/users/me', { homeCity: 'Berlin' }, 'pending').expect(200);
  const profile = (await send('get', `/users/${fixtureId(1)}`, {}, 'visitor').expect(200)).body;
  expect(profile).toMatchObject({ ...input, emailVerified: true });
  for (const key of [
    'email',
    'passwordHash',
    'roles',
    'status',
    'notificationPrefs',
    'twoFactor',
    'preferredMode',
  ])
    expect(profile).not.toHaveProperty(key);
  const listings = (
    await send('get', `/users/${fixtureId(2)}/listings?limit=2`, {}, 'visitor').expect(200)
  ).body;
  expect(listings.total).toBe(6);
  expect(listings.data).toHaveLength(2);
  expect(
    listings.data.every(
      (listing) => listing.hostId === fixtureId(2) && !listing.location && !listing.address.line1,
    ),
  ).toBe(true);
  await User.updateOne({ _id: fixtureId(4) }, { $set: { status: 'suspended' } });
  await send('get', `/users/${fixtureId(4)}`, {}, 'visitor').expect(404);
  await send('get', '/users/bad', {}, 'visitor').expect(400);
  await send('get', `/users/${fixtureId(999999)}`, {}, 'visitor').expect(404);
});
it('avatar upload decodes bytes, crops to 400 square, strips metadata and respects the production guard', async () => {
  const buffer = await sharp({
    create: { width: 800, height: 600, channels: 3, background: '#0e7c7b' },
  })
    .jpeg()
    .toBuffer();
  const upload = (target, data) =>
    request(target)
      .put('/api/users/me/avatar')
      .set('Origin', target.locals.env.APP_URL)
      .set('Cookie', cookies.guest)
      .attach('photo', data, 'portrait.jpg');
  const result = (await upload(app, buffer).expect(200)).body.user;
  expect(Object.keys(result.avatar)).toEqual(['url']);
  const bytes = await readFile(new URL(`../../${result.avatar.url.slice(1)}`, import.meta.url));
  const metadata = await sharp(bytes).metadata();
  expect(metadata).toMatchObject({ width: 400, height: 400, format: 'webp' });
  expect(metadata.exif).toBeUndefined();
  await upload(app, Buffer.from('<svg>not a photo</svg>')).expect(400);
  const productionEnv = testEnv(productionSource),
    production = createApp({ env: productionEnv, logger });
  const token = await createSession(fixtureId(1), {}, productionEnv);
  await request(production)
    .put('/api/users/me/avatar')
    .set('Origin', productionEnv.APP_URL)
    .set('Cookie', `ebd_at=${token.accessToken}`)
    .attach('photo', buffer, 'portrait.jpg')
    .expect(403);
});
