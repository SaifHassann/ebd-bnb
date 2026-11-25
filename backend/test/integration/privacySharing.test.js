import { beforeAll, afterAll, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { createApp } from '../../app.js';
import { connectDatabase } from '../../db.js';
import { createLogger } from '../../config/logger.js';
import { testEnv } from '../helpers.js';
import { setClock, resetClock } from '../../utils/clock.js';
import { User } from '../../models/User.js';
import { Booking } from '../../models/Booking.js';
import { Listing } from '../../models/Listing.js';
import { Wishlist } from '../../models/Wishlist.js';
import { Review } from '../../models/Review.js';
import { DevEmail } from '../../models/DevEmail.js';
import { Session } from '../../models/Session.js';
import { reviewDtos } from '../../services/reviewService.js';
import { createSession } from '../../services/sessionService.js';
import { fixtureId, demoAccounts, secureDemoAccount } from '../../seed/fixtures.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
const api = (method, path, token) => {
  const r = request(app)[method]('/api' + path);
  return token ? r.set('Authorization', 'Bearer ' + token) : r;
};
let close;
beforeAll(async () => {
  setClock(() => new Date('2028-06-01T12:00:00Z'));
  close = await connectDatabase(env, logger);
});
afterAll(async () => {
  resetClock();
  await close?.();
});
it('exports only participant data, requires the current credential and erases the identity and both session transports', async () => {
  const account = {
    name: 'Privacy Guest',
    email: 'private-account@example.test',
    password: randomUUID(),
  };
  const signup = await api('post', '/auth/register').send(account).expect(201);
  const { token, user } = signup.body;
  const login = await api('post', '/auth/login')
    .send({ email: account.email, password: account.password })
    .expect(200);
  const list = await Listing.create({
    hostId: user._id,
    title: 'Own listing',
    address: { line1: 'Private street' },
    status: 'draft',
  });
  const review = await Review.create({
    bookingId: fixtureId(99920),
    listingId: list._id,
    authorId: user._id,
    subjectUserId: fixtureId(2),
    direction: 'host_to_guest',
    ratings: { overall: 5 },
    comment: 'Considerate guest throughout the visit.',
    publishedAt: new Date(),
  });
  const exported = (
    await api('get', '/users/me/export', token).expect(200).expect('Cache-Control', 'no-store')
  ).body;
  expect(exported.profile.email).toBe(account.email);
  expect(exported.listings.map((l) => l.title)).toEqual(['Own listing']);
  expect(exported.reviews).toHaveLength(1);
  expect(exported.messages).toEqual([]);
  expect(exported.bookings).toEqual([]);
  expect(JSON.stringify(exported)).not.toMatch(
    /tokenHash|knownDevices|password|clientSecret|secretEnc/,
  );
  await api('delete', '/users/me', token).send({ password: 'incorrect' }).expect(401);
  await api('delete', '/users/me', token).send({ password: account.password }).expect(204);
  await api('get', '/auth/me', token).expect(401);
  await api('get', '/auth/me')
    .set('Cookie', login.headers['set-cookie'].map((c) => c.split(';')[0]).join('; '))
    .expect(401);
  expect(await Session.countDocuments({ userId: user._id })).toBe(0);
  expect(await DevEmail.countDocuments({ to: account.email })).toBe(0);
  expect((await Listing.findById(list._id).lean()).status).toBe('unlisted');
  const removed = await User.collection.findOne({ email: account.email });
  expect(removed).toBeNull();
  expect((await reviewDtos([review.toObject()]))[0].author).toEqual({ firstName: 'Former user' });
});
it('erases a former host’s street address and photos from historical receipts while retaining the contracted price', async () => {
  const password = randomUUID();
  const account = (
    await api('post', '/auth/register')
      .send({ name: 'Former Host', email: 'historical-host@example.test', password })
      .expect(201)
  ).body;
  const original = await Booking.findById(fixtureId(70002)).lean();
  const booking = await Booking.create({
    ...original,
    _id: undefined,
    hostId: account.user._id,
    code: 'EBD-PRIVACY1',
    idempotencyKey: undefined,
  });
  expect(booking.bookedTerms.address.line1).toBeTruthy();
  const price = booking.priceSnapshot.toObject();
  await api('delete', '/users/me', account.token).send({ password }).expect(204);
  const receipt = await Booking.findById(booking._id).lean();
  expect(receipt.bookedTerms.address.line1).toBeUndefined();
  expect(receipt.bookedTerms.address.postalCode).toBeUndefined();
  expect(receipt.bookedTerms.location).toBeUndefined();
  expect(receipt.bookedTerms.photos).toEqual([]);
  expect(receipt.bookedTerms.title).toBe('Former listing');
  expect(receipt.priceSnapshot).toEqual(price);
});
it('blocks current or future confirmed stays for either participant and requires the configured second factor', async () => {
  const booking = await Booking.findById(fixtureId(70001)).lean();
  expect(booking.status).toBe('confirmed');
  for (const [id, password] of [
    [booking.guestId, demoAccounts[0].password],
    [booking.hostId, demoAccounts[1].password],
  ]) {
    const { accessToken } = await createSession(id, {}, env);
    const res = await api('delete', '/users/me', accessToken).send({ password }).expect(409);
    expect(res.body.code).toBe('ACTIVE_BOOKINGS');
    await api('get', '/auth/me', accessToken).expect(200);
  }
  const secure = await User.findOne({ email: secureDemoAccount.email });
  const { accessToken } = await createSession(secure._id, {}, env);
  await api('delete', '/users/me', accessToken)
    .send({ password: secureDemoAccount.password })
    .expect(401);
});
it('recognizes a persistent browser, sends a mandatory email once for a new device and ignores failed logins', async () => {
  const account = {
    name: 'Device Owner',
    email: 'device-owner@example.test',
    password: randomUUID(),
  };
  const first = randomUUID(),
    second = randomUUID();
  const signup = await api('post', '/auth/register')
    .set('X-Device-Id', first)
    .send(account)
    .expect(201);
  await User.updateOne(
    { _id: signup.body.user._id },
    { $set: { emailVerifiedAt: new Date(), 'notificationPrefs.messages': false } },
  );
  const login = (id, password) =>
    api('post', '/auth/login').set('X-Device-Id', id).send({ email: account.email, password });
  await login(first, account.password).expect(200);
  await login(second, 'incorrect').expect(401);
  const filter = { to: account.email, subject: 'New sign-in from a new device' };
  expect(await DevEmail.countDocuments(filter)).toBe(0);
  await Promise.all([
    login(second, account.password).expect(200),
    login(second, account.password).expect(200),
  ]);
  const mail = await DevEmail.find(filter).lean();
  expect(mail).toHaveLength(1);
  expect(mail[0].text).toContain('/account/login-security');
  expect(mail[0].text).not.toContain(second);
});
it('shares only visible homes, counts all histogram prices before applying the selected range and revokes old links', async () => {
  const { accessToken } = await createSession(fixtureId(1), {}, env),
    other = (await createSession(fixtureId(3), {}, env)).accessToken;
  const list = await Wishlist.create({
    userId: fixtureId(1),
    name: 'Weekend routes',
    listingIds: [fixtureId(1001), fixtureId(99999)],
  });
  const path = '/wishlists/' + list._id + '/share';
  await api('post', path, other).send({}).expect(403);
  const share = async () =>
    (await api('post', path, accessToken).send({}).expect(201)).body.path.split('#')[1];
  const a = await share();
  const read = (token) => api('get', '/shared-wishlists').query({ token });
  const visible = (await read(a).expect(200)).body;
  expect(visible.total).toBe(1);
  expect(visible.data[0]._id).toBe(fixtureId(1001));
  expect(visible).not.toHaveProperty('listingIds');
  expect(visible).not.toHaveProperty('userId');
  const b = await share();
  expect(a).not.toBe(b);
  await read(a).expect(404);
  expect((await Wishlist.findById(list._id).select('+shareTokenHash')).shareTokenHash).not.toBe(b);
  await api('delete', path, accessToken).send({}).expect(204);
  await read(b).expect(404);
  const all = (await api('get', '/listings?histogram=true&limit=1').expect(200)).body;
  const capped = (await api('get', '/listings?histogram=true&maxPrice=1&limit=1').expect(200)).body;
  expect(all.priceHistogram.reduce((sum, b) => sum + b.count, 0)).toBe(all.total);
  expect(capped.priceHistogram).toEqual(all.priceHistogram);
  expect(capped.total).toBe(0);
});
