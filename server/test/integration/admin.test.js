import { beforeAll, afterAll, beforeEach, it, expect, vi } from 'vitest';
import request from 'supertest';
import mongoose from 'mongoose';
import { calculatePrice } from '@ebd/shared';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { User } from '../../src/models/User.js';
import { Listing } from '../../src/models/Listing.js';
import { Session } from '../../src/models/Session.js';
import { Booking } from '../../src/models/Booking.js';
import { AuditLog } from '../../src/models/AuditLog.js';
import { AdminNote } from '../../src/models/AdminNote.js';
import { PlatformSettings } from '../../src/models/PlatformSettings.js';
import { Notification } from '../../src/models/BookingCommunication.js';
import { DevEmail } from '../../src/models/DevEmail.js';
import { AuthToken } from '../../src/models/AuthToken.js';
import { createSession } from '../../src/services/sessionService.js';
import { readdirSync } from 'node:fs';
import { adminRoutes } from '../../src/routes/adminRoutes.js';
import { listingRoutes } from '../../src/routes/listingRoutes.js';
import { effectiveSettings } from '../../src/services/settingsService.js';
import { setClock, resetClock, now } from '../../src/utils/clock.js';
const routeDirectory = new URL('../../src/routes/', import.meta.url);
const routeModules = await Promise.all(
  readdirSync(routeDirectory)
    .filter((file) => file.endsWith('Routes.js'))
    // Runtime discovery must include newly added routes, not Vite's cached import map.
    .map((file) => import(/* @vite-ignore */ new URL(file, routeDirectory).href)),
);
const allRoutes = routeModules.flatMap((module) =>
  Object.entries(module)
    .filter(([name, value]) => name.endsWith('Routes') && Array.isArray(value))
    .flatMap(([, value]) => value),
);
const env = testEnv();
const logger = createLogger(env);
let app, close, cookies, unverifiedId;
const missing = fixtureId(999999);
const uid = fixtureId(1),
  hid = fixtureId(2),
  aid = fixtureId(3);
const cookie = async (id) => {
  const session = await createSession(id, { userAgent: 'Admin tests', ip: '127.0.0.1' }, env);
  return `ebd_at=${session.accessToken}; ebd_rt=${session.refreshToken}`;
};
const send = (method, path, body = {}, who = 'admin') => {
  const req = request(app)[method](`/api${path}`).set('Origin', env.APP_URL);
  if (cookies[who]) req.set('Cookie', cookies[who]);
  return req.send(body);
};
const reason = { reason: 'Reviewed by support' };
const audit = async (action, targetId) => {
  const entries = await AuditLog.find({ action, targetId: String(targetId) }).lean();
  expect(entries).toHaveLength(1);
  expect(String(entries[0].actorId)).toBe(aid);
  expect(entries[0].reason.length).toBeGreaterThan(2);
  return entries[0];
};
beforeAll(async () => {
  close = await connectDatabase(env, logger);
  setClock(() => new Date('2028-06-01T12:00:00Z'));
  unverifiedId = (
    await User.create({ firstName: 'Pending', lastName: 'Guest', email: 'pending@admin.test' })
  )._id;
});
afterAll(async () => {
  resetClock();
  await close?.();
});
beforeEach(async () => {
  vi.restoreAllMocks();
  app = createApp({ env, logger });
  await Promise.all([
    AuditLog.deleteMany({}),
    AdminNote.deleteMany({}),
    PlatformSettings.deleteMany({}),
    Session.deleteMany({}),
    Booking.deleteMany({}),
    DevEmail.deleteMany({}),
    AuthToken.deleteMany({}),
    User.updateMany(
      { _id: mongoose.trusted({ $in: [uid, hid] }) },
      { $set: { status: 'active', preferredMode: 'traveling' } },
    ),
  ]);
  cookies = {
    visitor: '',
    guest: await cookie(uid),
    host: await cookie(hid),
    admin: await cookie(aid),
    unverified: await cookie(unverifiedId),
  };
});
it.each(['visitor', 'unverified', 'guest', 'host'])(
  'ROLE-2 authorization table rejects %s on every admin/host-only route',
  async (who) => {
    const protectedRoutes = allRoutes.filter(
      (route) => route.path.startsWith('/admin/') || route.role === 'host',
    );
    expect(protectedRoutes.filter((route) => route.path.startsWith('/admin/'))).toHaveLength(
      adminRoutes.length,
    );
    for (const route of protectedRoutes) {
      if (route.role === 'host' && who === 'host') continue;
      const path = route.path.replace(':sessionId', missing).replace(':id', uid);
      await send(route.method, path, {}, who).expect(who === 'visitor' ? 401 : 403);
    }
    await send('get', '/admin/unknown', {}, who).expect(who === 'visitor' ? 401 : 403);
  },
);
it('ROLE-2 verifies draft onboarding, ownership and every protected listing method without granting host', async () => {
  const listing = await Listing.create({ hostId: uid, title: 'Role draft' });
  for (const route of listingRoutes.filter((r) => r.protected)) {
    const path = route.path.replace(':id', String(listing._id));
    await send(route.method, path, {}, 'visitor').expect(401);
    await send(route.method, path, {}, 'unverified').expect(403);
  }
  await send('get', `/hosting/listings/${listing._id}`, {}, 'host').expect(403);
  await send('get', '/hosting/listings', {}, 'guest').expect(200);
  expect((await User.findById(uid)).roles).toEqual(['guest']);
});
it('admin user search/filter/pagination, profile and safe session DTOs reject injection and malformed IDs', async () => {
  const list = (
    await send('get', '/admin/users?q=nour&role=guest&status=active&limit=1').expect(200)
  ).body;
  expect(list.data).toHaveLength(1);
  expect(list.data[0]._id).toBe(uid);
  expect(list.limit).toBe(1);
  expect((await send('get', '/admin/users?q=%5B.*').expect(200)).body.total).toBe(0);
  await send('get', '/admin/users?roles[$ne]=admin').expect(400);
  await send('get', '/admin/users?limit=51').expect(400);
  await send('get', '/admin/users/bad').expect(400);
  await send('get', `/admin/users/${missing}`).expect(404);
  const user = (await send('get', `/admin/users/${uid}`).expect(200)).body;
  expect(user.email).toBe('guest@ebdbnb.test');
  const sessions = (await send('get', `/admin/users/${uid}/sessions`).expect(200)).body;
  expect(sessions.data).toHaveLength(1);
  for (const key of ['tokenHash', 'familyId', 'replacedByHash', 'passwordHash', 'twoFactor', 'ip'])
    expect(Object.hasOwn(sessions.data[0], key)).toBe(false);
  expect(Object.hasOwn(user, 'passwordHash')).toBe(false);
});
it('suspension is audited, kills old access/refresh, blocks login, and reactivation never revives sessions', async () => {
  await send('patch', `/admin/users/${uid}`, { status: 'suspended', ...reason }).expect(200);
  const entry = await audit('user.status', uid);
  expect(entry.before).toEqual({ status: 'active' });
  expect(entry.after).toEqual({ status: 'suspended' });
  await send('get', '/auth/me', {}, 'guest').expect(401);
  await send('post', '/auth/refresh', {}, 'guest').expect(401);
  await send(
    'post',
    '/auth/login',
    { email: 'guest@ebdbnb.test', password: 'Nile!Stay602' },
    'visitor',
  ).expect(403);
  expect(await Session.countDocuments({ userId: uid, revokedAt: null })).toBe(0);
  await send('patch', `/admin/users/${uid}`, { status: 'active', ...reason }).expect(200);
  await send('get', '/auth/me', {}, 'guest').expect(401);
  await send(
    'post',
    '/auth/login',
    { email: 'guest@ebdbnb.test', password: 'Nile!Stay602' },
    'visitor',
  ).expect(200);
  expect(await AuditLog.countDocuments({ action: 'user.status' })).toBe(2);
});
it('admin/self protection, invalid state, missing reason, mass assignment and failed transaction leave no audit', async () => {
  await send('patch', `/admin/users/${aid}`, { status: 'suspended', ...reason }).expect(403);
  const other = await User.create({
    firstName: 'Second',
    lastName: 'Admin',
    email: 'second@admin.test',
    roles: ['guest', 'admin'],
  });
  await send('patch', `/admin/users/${other._id}`, { status: 'suspended', ...reason }).expect(403);
  await send('patch', `/admin/users/${uid}`, { status: 'active', ...reason }).expect(409);
  await send('patch', `/admin/users/${uid}`, {
    status: 'suspended',
    roles: ['admin'],
    ...reason,
  }).expect(400);
  await send('patch', `/admin/users/${uid}`, { status: 'suspended' }).expect(400);
  vi.spyOn(AuditLog, 'create').mockRejectedValueOnce(new Error('Audit storage unavailable'));
  await send('patch', `/admin/users/${uid}`, { status: 'suspended', ...reason }).expect(500);
  expect((await User.findById(uid)).status).toBe('active');
  await send('get', '/auth/me', {}, 'guest').expect(200);
  expect(await AuditLog.countDocuments()).toBe(0);
});
it('force sign-out revokes one device family or all, audits each and validates user ownership', async () => {
  const second = await cookie(uid);
  const list = (await send('get', `/admin/users/${uid}/sessions`).expect(200)).body;
  const chosen = list.data[0]._id;
  await send('delete', `/admin/users/${uid}/sessions/${chosen}`, reason).expect(204);
  await audit('user.sessions.revoke', uid);
  expect(await Session.countDocuments({ userId: uid, revokedAt: null })).toBe(1);
  await send('delete', `/admin/users/${hid}/sessions/${chosen}`, reason).expect(404);
  await send('delete', `/admin/users/${uid}/sessions`, reason).expect(204);
  for (const value of [cookies.guest, second])
    await request(app).get('/api/auth/me').set('Cookie', value).expect(401);
  expect(await AuditLog.countDocuments({ action: 'user.sessions.revoke' })).toBe(2);
});
it('User 360 notes stay admin-private and password reset reuses single-use tokens without leaking them', async () => {
  const note = (
    await send('post', `/admin/users/${uid}/notes`, {
      text: 'Support verified the booking context.',
    }).expect(201)
  ).body;
  expect(note.text).toContain('Support');
  await audit('user.note', uid);
  expect((await send('get', `/admin/users/${uid}/notes`).expect(200)).body.total).toBe(1);
  expect(JSON.stringify((await send('get', '/auth/me', {}, 'guest')).body)).not.toContain(
    'Support',
  );
  await send('post', `/admin/users/${uid}/password-reset`, reason).expect(200);
  await audit('user.password-reset', uid);
  const mail = await DevEmail.findOne({ subject: 'Reset your password' }).lean();
  const token = mail.text.match(/token=([a-f\d]{64})/)[1];
  expect(JSON.stringify(await AuditLog.find().lean())).not.toContain(token);
  expect(
    await AuthToken.countDocuments({ userId: uid, usedAt: null, type: 'reset_password' }),
  ).toBe(1);
  await send('get', `/admin/users/${missing}/notes`).expect(404);
  await send('get', `/admin/users/${missing}/sessions`).expect(404);
  await send('patch', `/admin/users/${uid}`, { status: 'suspended', ...reason }).expect(200);
  await send('post', `/admin/users/${uid}/password-reset`, reason).expect(409);
});
it('listing suspension hides list/detail immediately; restores prior state independently of host suspension', async () => {
  const listing = await Listing.findOne({ hostId: hid, status: 'listed' }).lean();
  const path = `/admin/listings/${listing._id}`;
  await request(app).get(`/api/listings/${listing._id}`).expect(200);
  await send('patch', path, { suspended: true, ...reason }).expect(200);
  await audit('listing.status', listing._id);
  await request(app).get(`/api/listings/${listing._id}`).expect(404);
  const publicRows = (
    await request(app).get(`/api/listings?q=${encodeURIComponent(listing.title)}`)
  ).body.data;
  expect(publicRows.some((row) => row._id === String(listing._id))).toBe(false);
  expect(await DevEmail.countDocuments({ subject: 'Your listing was suspended' })).toBe(1);
  expect(
    await Notification.countDocuments({
      userId: hid,
      type: 'listing_suspended',
      title: 'Your listing was suspended',
    }),
  ).toBe(1);
  await send('patch', path, { suspended: true, ...reason }).expect(409);
  await send('patch', `/admin/users/${hid}`, { status: 'suspended', ...reason }).expect(200);
  await send('patch', path, { suspended: false, ...reason }).expect(200);
  await request(app).get(`/api/listings/${listing._id}`).expect(404);
  expect((await Listing.findById(listing._id)).status).toBe('listed');
  await send('patch', path, { suspended: true, ...reason }).expect(200);
  await send('patch', `/admin/users/${hid}`, { status: 'active', ...reason }).expect(200);
  await request(app).get(`/api/listings/${listing._id}`).expect(404);
  await send('patch', path, { suspended: false, ...reason }).expect(200);
  await request(app).get(`/api/listings/${listing._id}`).expect(200);
  expect(
    (
      await send(
        'get',
        `/admin/listings?hostId=${hid}&status=listed&q=${encodeURIComponent(listing.title)}`,
      ).expect(200)
    ).body.total,
  ).toBe(1);
  await send('patch', `/admin/listings/${missing}`, { suspended: true, ...reason }).expect(404);
  const draft = await Listing.create({ hostId: hid, title: 'Private draft' });
  await send('patch', `/admin/listings/${draft._id}`, { suspended: true, ...reason }).expect(200);
  await send('patch', `/admin/listings/${draft._id}`, { suspended: false, ...reason }).expect(200);
  expect((await Listing.findById(draft._id)).status).toBe('draft');
});
it('settings persist, fall back to env, update config/quotes, and never alter booked snapshots', async () => {
  const defaults = await effectiveSettings(env);
  expect(defaults.fees).toEqual({ guestBps: 1200, hostBps: 300, taxBps: 0 });
  const checkIn = '2028-06-10',
    checkOut = '2028-06-12',
    pricing = { pricePerNight: 10000 };
  const oldQuote = calculatePrice({ checkIn, checkOut, pricing, fees: defaults.fees });
  const booking = await Booking.create({
    code: 'EBD-SETTINGS-TEST',
    listingId: fixtureId(1001),
    guestId: uid,
    hostId: hid,
    type: 'instant',
    status: 'confirmed',
    checkIn,
    checkOut,
    nights: 2,
    guests: { adults: 1 },
    priceSnapshot: { ...oldQuote, currency: 'USD', fees: defaults.fees },
    policySnapshot: 'flexible',
    bookedTerms: {
      title: 'Booked home',
      timezone: 'UTC',
      scheduledCheckInAt: now(),
      scheduledCheckOutAt: now(),
    },
  });
  const snapshot = booking.toObject();
  const changed = {
    fees: { guestBps: 1500, hostBps: 500, taxBps: 1000 },
    announcement: { enabled: true, text: 'Welcome to the new season' },
    ...reason,
  };
  await send('patch', '/admin/settings', changed).expect(200);
  const entry = await audit('settings.update', 'platform');
  expect(entry.before.fees).toEqual(defaults.fees);
  const config = (await request(app).get('/api/config').expect(200)).body;
  expect(config.fees).toEqual(changed.fees);
  expect(config.announcement).toEqual(changed.announcement);
  expect(calculatePrice({ checkIn, checkOut, pricing, fees: config.fees }).total).toBe(25300);
  expect((await Booking.findById(booking._id)).toObject()).toEqual(snapshot);
  expect((await send('get', '/admin/settings').expect(200)).body.fees).toEqual(changed.fees);
  for (const fees of [
    { guestBps: -1, hostBps: 0, taxBps: 0 },
    { guestBps: 10001, hostBps: 0, taxBps: 0 },
    { guestBps: 1.5, hostBps: 0, taxBps: 0 },
  ])
    await send('patch', '/admin/settings', { ...changed, fees }).expect(400);
  await send('patch', '/admin/settings', {
    ...changed,
    announcement: { enabled: true, text: '' },
  }).expect(400);
  await send('patch', '/admin/settings', { ...changed, approvalRequired: 'true' }).expect(400);
  expect(await AuditLog.countDocuments()).toBe(1);
  vi.spyOn(AuditLog, 'create').mockRejectedValueOnce(new Error('Audit failed'));
  await send('patch', '/admin/settings', { ...changed, fees: defaults.fees }).expect(500);
  expect((await effectiveSettings(env)).fees).toEqual(changed.fees);
});
it('audit viewer filters/paginates by actor/target/action; empty results and mode persistence isolate users', async () => {
  await send('post', `/admin/users/${uid}/notes`, { text: 'Read account context' }).expect(201);
  const query = `/admin/audit-logs?action=user.note&targetType=user&targetId=${uid}&actorId=${aid}&page=1&limit=1`;
  expect((await send('get', query).expect(200)).body.total).toBe(1);
  expect((await send('get', '/admin/audit-logs?action=missing').expect(200)).body.data).toEqual([]);
  await send('patch', '/users/me/mode', { mode: 'hosting' }, 'unverified').expect(403);
  await send('patch', '/users/me/mode', { mode: 'admin' }, 'guest').expect(400);
  await send('patch', '/users/me/mode', { mode: 'hosting' }, 'guest').expect(200);
  expect((await send('get', '/auth/me', {}, 'guest')).body.user.preferredMode).toBe('hosting');
  expect((await send('get', '/auth/me', {}, 'host')).body.user.preferredMode).toBe('traveling');
  await send('patch', '/users/me/mode', { mode: 'traveling' }, 'guest').expect(200);
  await send('patch', '/users/me/mode', { mode: 'hosting' }, 'admin').expect(200);
  expect((await send('get', '/auth/me')).body.user.modeChosenAt).toBe(now().toISOString());
});
