import { beforeAll, beforeEach, afterAll, it, expect, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { generate } from 'otplib';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { testEnv } from '../helpers.js';
import { User } from '../../src/models/User.js';
import { Session } from '../../src/models/Session.js';
import { AuthToken } from '../../src/models/AuthToken.js';
import { AuditLog } from '../../src/models/AuditLog.js';
import { DevEmail } from '../../src/models/DevEmail.js';
import { now, setClock, resetClock } from '../../src/utils/clock.js';
import { hashToken } from '../../src/utils/authCrypto.js';
import { decryptSecret, backupHash } from '../../src/utils/twoFactorCrypto.js';
import { createSession } from '../../src/services/sessionService.js';
import { secureDemoAccount } from '../../seed/fixtures.js';
const env = testEnv({ GOOGLE_CLIENT_ID: '123-phase9.apps.googleusercontent.com' }),
  logger = createLogger(env);
let app, close, passwordHash, instant, verifier, seededSecure;
const password = 'Compass!River602',
  email = 'mina@example.test';
const cookies = (res) => res.headers['set-cookie'].map((v) => v.split(';')[0]).join('; ');
const send = (method, path, body, cookie = '') => {
  const client = request(app);
  return client[method]('/api' + path)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookie)
    .send(body);
};
const makeUser = (overrides = {}) =>
  User.create({
    firstName: 'Mina',
    lastName: 'Guest',
    email,
    passwordHash,
    emailVerifiedAt: now(),
    ...overrides,
  });
const claims = (overrides = {}) => ({
  sub: 'google-mina',
  email,
  email_verified: true,
  aud: env.GOOGLE_CLIENT_ID,
  given_name: 'Mina',
  family_name: 'Guest',
  ...overrides,
});
const login = () => send('post', '/auth/login', { email, password }).expect(200);
const totp = (secret) => generate({ secret, epoch: Math.floor(now().getTime() / 1000) });
const enable = async (cookie) => {
  const setup = (await send('post', '/auth/2fa/setup', {}, cookie).expect(201)).body;
  const result = await send('post', '/auth/2fa', { code: await totp(setup.secret) }, cookie).expect(
    201,
  );
  return { ...setup, codes: result.body.backupCodes };
};
beforeAll(async () => {
  close = await connectDatabase(env, logger);
  seededSecure = await User.findOne({ email: secureDemoAccount.email }).select('+twoFactor').lean();
  passwordHash = await bcrypt.hash(password, 12);
});
beforeEach(async () => {
  instant = new Date('2028-06-01T12:00:00Z');
  setClock(() => instant);
  await Promise.all([
    User.deleteMany({}),
    Session.deleteMany({}),
    AuthToken.deleteMany({}),
    AuditLog.deleteMany({}),
    DevEmail.deleteMany({}),
  ]);
  verifier = vi.fn().mockResolvedValue(claims());
  app = createApp({ env, logger, googleVerifier: verifier });
});
afterAll(async () => {
  resetClock();
  await close?.();
});
it('development seed has the fourth verified, encrypted TOTP demo account', () => {
  expect(seededSecure.twoFactor.enabled).toBe(true);
  expect(seededSecure.emailVerifiedAt).toBeTruthy();
  expect(
    decryptSecret(
      seededSecure.twoFactor.secretEnc,
      env.TWO_FACTOR_ENCRYPTION_KEY,
      seededSecure._id,
    ),
  ).toBe(secureDemoAccount.secret);
  expect(seededSecure.twoFactor.secretEnc).not.toContain(secureDemoAccount.secret);
});
it('AUTH-8 Google creates a verified account, then matches its stable Google subject before email', async () => {
  const first = await send('post', '/auth/google', { credential: 'mock-id-token' }).expect(200);
  expect(first.body.user.emailVerifiedAt).toBeTruthy();
  expect(first.body.user.roles).toEqual(['guest']);
  expect(JSON.stringify(first.body)).not.toMatch(/googleId|passwordHash|secretEnc/);
  verifier.mockResolvedValue(claims({ email: 'changed@example.test' }));
  const second = await send('post', '/auth/google', { credential: 'mock-id-token' }).expect(200);
  expect(second.body.user._id).toBe(first.body.user._id);
  expect(await User.countDocuments()).toBe(1);
  expect((await send('get', '/auth/security', undefined, cookies(second))).body.hasPassword).toBe(
    false,
  );
  expect(verifier).toHaveBeenCalledTimes(2);
});
it('AUTH-8 existing verified password account links by email without losing its password', async () => {
  const user = await makeUser();
  const response = await send('post', '/auth/google', { credential: 'mock-id-token' }).expect(200);
  expect(response.body.user._id).toBe(String(user._id));
  const stored = await User.findById(user._id).select('+passwordHash +googleId');
  expect(stored.passwordHash).toBe(passwordHash);
  expect(stored.googleId).toBe('google-mina');
  await login();
});
it('OQ-42 unverified takeover clears password, all sessions/tokens and all pending/enabled 2FA; first password uses reset email', async () => {
  const user = await makeUser({
    emailVerifiedAt: undefined,
    twoFactor: {
      enabled: true,
      secretEnc: 'old',
      pendingSecretEnc: 'pending',
      backupCodeHashes: ['old'],
    },
  });
  const previous = await createSession(user._id, {}, env);
  const oldCookie = `ebd_at=${previous.accessToken}; ebd_rt=${previous.refreshToken}`;
  for (const type of ['verify_email', 'reset_password', 'login_2fa'])
    await AuthToken.create({
      userId: user._id,
      type,
      tokenHash: hashToken(type),
      expiresAt: new Date(now().getTime() + 3600000),
    });
  const takeover = await send('post', '/auth/google', { credential: 'mock-id-token' }).expect(200);
  expect(takeover.body.twoFactorRequired).toBeUndefined();
  const stored = await User.findById(user._id).select('+passwordHash +twoFactor +googleId');
  expect(stored.passwordHash).toBeUndefined();
  expect(stored.twoFactor).toBeUndefined();
  expect(await AuthToken.countDocuments({ usedAt: null })).toBe(0);
  await send('get', '/auth/me', undefined, oldCookie).expect(401);
  await send('post', '/auth/refresh', {}, oldCookie).expect(401);
  await send('post', '/auth/login', { email, password }).expect(401);
  await send('delete', '/auth/google-link', {}, cookies(takeover)).expect(409);
  await send(
    'patch',
    '/auth/password',
    { currentPassword: password, password: 'Better!River602' },
    cookies(takeover),
  ).expect(409);
  await send('post', '/auth/password-reset', { email }).expect(200);
  const mail = await DevEmail.findOne({ subject: 'Reset your password' });
  const token = mail.text.match(/token=([a-f\d]{64})/)[1];
  await send('post', '/auth/password-reset/confirmation', {
    token,
    password: 'Better!River602',
  }).expect(200);
  await send('get', '/auth/me', undefined, cookies(takeover)).expect(401);
  await send('post', '/auth/login', { email, password: 'Better!River602' }).expect(200);
});
it('Google verifier failures, audience/unverified claims, disabled provider and suspension cannot create sessions', async () => {
  for (const bad of [
    claims({ aud: 'other' }),
    claims({ email_verified: false }),
    claims({ sub: '' }),
    claims({ email: 'bad' }),
  ]) {
    verifier.mockResolvedValue(bad);
    await send('post', '/auth/google', { credential: 'mock' }).expect(401);
  }
  verifier.mockRejectedValue(new Error('provider secret must not leak'));
  const failure = await send('post', '/auth/google', { credential: 'mock' }).expect(401);
  expect(JSON.stringify(failure.body)).not.toContain('provider secret');
  expect(await Session.countDocuments()).toBe(0);
  verifier.mockResolvedValue(claims());
  await makeUser({ status: 'suspended' });
  await send('post', '/auth/google', { credential: 'mock' }).expect(403);
  app = createApp({ env: testEnv(), logger, googleVerifier: verifier });
  await send('post', '/auth/google', { credential: 'mock' }).expect(409);
});
it('AUTH-11 explicit Google link/unlink checks identity, conflicts and password availability', async () => {
  const user = await makeUser(),
    cookie = cookies(await login());
  verifier.mockResolvedValue(claims({ email: 'other@example.test' }));
  await send('post', '/auth/google-link', { credential: 'mock' }, cookie).expect(403);
  verifier.mockResolvedValue(claims());
  await send('post', '/auth/google-link', { credential: 'mock' }, cookie).expect(200);
  expect((await send('get', '/auth/security', undefined, cookie)).body.googleLinked).toBe(true);
  verifier.mockResolvedValue(claims({ sub: 'another-google-subject' }));
  await send('post', '/auth/google-link', { credential: 'mock' }, cookie).expect(409);
  await send('delete', '/auth/google-link', {}, cookie).expect(204);
  expect((await User.findById(user._id).select('+googleId')).googleId).toBeUndefined();
  expect(await DevEmail.countDocuments()).toBe(2);
});
it('OQ-43 unverified users cannot set up or enable 2FA; pending secret is encrypted and confirmation is required', async () => {
  const user = await makeUser({ emailVerifiedAt: undefined }),
    cookie = cookies(await login());
  await send('post', '/auth/2fa/setup', {}, cookie).expect(403);
  await send('post', '/auth/2fa', { code: '000000' }, cookie).expect(403);
  await User.updateOne({ _id: user._id }, { emailVerifiedAt: now() });
  await send('post', '/auth/2fa', { code: '000000' }, cookie).expect(409);
  const setup = (await send('post', '/auth/2fa/setup', {}, cookie).expect(201)).body;
  expect(setup.qrCode).toMatch(/^data:image\/png;base64,/);
  expect(new URL(setup.otpauthUri).searchParams.get('secret')).toBe(setup.secret);
  const stored = await User.findById(user._id).select('+twoFactor');
  expect(stored.twoFactor.enabled).toBe(false);
  expect(stored.twoFactor.pendingSecretEnc).not.toContain(setup.secret);
  const wrong = (await totp(setup.secret)) === '000000' ? '999999' : '000000';
  await send('post', '/auth/2fa', { code: wrong }, cookie).expect(401);
  const enabled = await send(
    'post',
    '/auth/2fa',
    { code: await totp(setup.secret) },
    cookie,
  ).expect(201);
  expect(enabled.body.backupCodes).toHaveLength(10);
  expect(new Set(enabled.body.backupCodes).size).toBe(10);
  const final = await User.findById(user._id).select('+twoFactor');
  expect(final.twoFactor.pendingSecretEnc).toBeUndefined();
  expect(final.twoFactor.backupCodeHashes).toEqual(enabled.body.backupCodes.map(backupHash));
  expect(JSON.stringify(final.toJSON())).not.toMatch(/twoFactor|secretEnc|backupCode/);
  await send('post', '/auth/2fa/setup', {}, cookie).expect(409);
  await send('post', '/auth/2fa', { code: await totp(setup.secret) }, cookie).expect(409);
});
it('AUTH-9 password and Google require a single-use challenge; no authenticated cookies before valid TOTP', async () => {
  await makeUser({ googleId: 'google-mina' });
  const cookie = cookies(await login()),
    setup = await enable(cookie);
  const first = await login();
  expect(first.body.twoFactorRequired).toBe(true);
  expect(first.headers['set-cookie'].every((v) => !/ebd_at=ey/.test(v))).toBe(true);
  const claims = jwt.decode(first.body.challengeToken);
  expect(claims.exp - claims.iat).toBe(300);
  await send('get', '/auth/me', undefined, `ebd_at=${first.body.challengeToken}`).expect(401);
  const code = await totp(setup.secret);
  const wrong = code === '000000' ? '999999' : '000000';
  await send('post', '/auth/login/2fa', {
    challengeToken: first.body.challengeToken,
    code: wrong,
  }).expect(401);
  const success = await send('post', '/auth/login/2fa', {
    challengeToken: first.body.challengeToken,
    code,
  }).expect(200);
  await send('get', '/auth/me', undefined, cookies(success)).expect(200);
  await send('post', '/auth/login/2fa', { challengeToken: first.body.challengeToken, code }).expect(
    401,
  );
  const google = await send('post', '/auth/google', { credential: 'mock' }).expect(200);
  expect(google.body.twoFactorRequired).toBe(true);
  await send('post', '/auth/login/2fa', {
    challengeToken: google.body.challengeToken,
    code,
  }).expect(200);
});
it('AUTH-9 expired/tampered challenges fail and five failed codes exhaust a challenge', async () => {
  await makeUser();
  const setup = await enable(cookies(await login()));
  const challenge = (await login()).body.challengeToken;
  instant = new Date(instant.getTime() + 300000);
  await send('post', '/auth/login/2fa', {
    challengeToken: challenge,
    code: await totp(setup.secret),
  }).expect(401);
  await send('post', '/auth/login/2fa', { challengeToken: 'invalid', code: '000000' }).expect(401);
  const fresh = (await login()).body.challengeToken;
  const valid = await totp(setup.secret),
    wrong = valid === '000000' ? '999999' : '000000';
  for (let n = 0; n < 5; n++)
    await send('post', '/auth/login/2fa', { challengeToken: fresh, code: wrong }).expect(
      n === 4 ? 429 : 401,
    );
  await send('post', '/auth/login/2fa', { challengeToken: fresh, code: valid }).expect(401);
});
it('OQ-43 backup consumption and challenge consumption are atomic under concurrent requests', async () => {
  await makeUser();
  const setup = await enable(cookies(await login()));
  const a = (await login()).body.challengeToken,
    b = (await login()).body.challengeToken;
  const responses = await Promise.all(
    [a, b].map((challengeToken) =>
      send('post', '/auth/login/2fa', { challengeToken, code: setup.codes[0].toLowerCase() }),
    ),
  );
  expect(responses.map((r) => r.status).sort()).toEqual([200, 401]);
  const remaining = await User.findOne({ email }).select('+twoFactor');
  expect(remaining.twoFactor.backupCodeHashes).toHaveLength(9);
  const c = (await login()).body.challengeToken;
  const same = await Promise.all(
    [1, 2].map(() => send('post', '/auth/login/2fa', { challengeToken: c, code: setup.codes[1] })),
  );
  expect(same.map((r) => r.status).sort()).toEqual([200, 401]);
});
it('AUTH-14 exact ten-minute boundary, refresh preserving recency, password reauthentication and established 2FA', async () => {
  await makeUser();
  let cookie = cookies(await login());
  const setup = await enable(cookie);
  instant = new Date(instant.getTime() + 600000);
  cookie = cookies(await send('post', '/auth/refresh', {}, cookie).expect(200));
  for (const [method, path, body] of [
    ['post', '/auth/2fa/setup', {}],
    ['post', '/auth/2fa', { code: '000000' }],
    ['post', '/auth/2fa/backup-codes', {}],
    ['delete', '/auth/2fa', { password }],
    ['post', '/auth/google-link', { credential: 'mock' }],
    ['delete', '/auth/google-link', {}],
  ]) {
    expect((await send(method, path, body, cookie).expect(403)).body.code).toBe(
      'RECENT_AUTH_REQUIRED',
    );
  }
  await send('post', '/auth/reauthentication', { password: 'incorrect' }, cookie).expect(401);
  await send('post', '/auth/reauthentication', { password }, cookie).expect(401);
  await send('post', '/auth/reauthentication', { password, code: setup.codes[0] }, cookie).expect(
    200,
  );
  const regenerated = await send('post', '/auth/2fa/backup-codes', {}, cookie).expect(201);
  expect(regenerated.body.backupCodes).toHaveLength(10);
  const challengeToken = (await login()).body.challengeToken;
  await send('post', '/auth/login/2fa', { challengeToken, code: setup.codes[1] }).expect(401);
  await send('post', '/auth/login/2fa', {
    challengeToken,
    code: regenerated.body.backupCodes[0],
  }).expect(200);
  await send('delete', '/auth/2fa', { password: 'wrong' }, cookie).expect(401);
  await send('delete', '/auth/2fa', { password }, cookie).expect(204);
  expect((await login()).body.user.email).toBe(email);
  expect(await DevEmail.countDocuments({ subject: 'Two-factor authentication enabled' })).toBe(1);
  expect(await DevEmail.countDocuments({ subject: 'Two-factor authentication disabled' })).toBe(1);
});
it('Google-only reauthentication matches the linked subject and requires 2FA; disabling requires TOTP', async () => {
  await makeUser({ passwordHash: undefined, googleId: 'google-mina' });
  const cookie = cookies(await send('post', '/auth/google', { credential: 'mock' }).expect(200));
  const setup = await enable(cookie);
  verifier.mockResolvedValue(claims({ sub: 'someone-else' }));
  await send(
    'post',
    '/auth/reauthentication',
    { credential: 'mock', code: await totp(setup.secret) },
    cookie,
  ).expect(401);
  verifier.mockResolvedValue(claims());
  await send('post', '/auth/reauthentication', { credential: 'mock' }, cookie).expect(401);
  await send(
    'post',
    '/auth/reauthentication',
    { credential: 'mock', code: await totp(setup.secret) },
    cookie,
  ).expect(200);
  await send('delete', '/auth/2fa', { code: setup.codes[0] }, cookie).expect(401);
  await send('delete', '/auth/2fa', { code: await totp(setup.secret) }, cookie).expect(204);
});
it('AUTH-10 devices retain creation time after rotation, mask IP, track activity and enforce self-only revocation', async () => {
  const user = await makeUser();
  const first = cookies(await login()),
    second = cookies(await login());
  const other = await makeUser({ email: 'other@example.test' }),
    otherSession = await createSession(other._id, {}, env);
  const before = (await send('get', '/auth/sessions?limit=1', undefined, first).expect(200)).body;
  expect(before).toMatchObject({ page: 1, limit: 1, total: 2 });
  instant = new Date(instant.getTime() + 60000);
  const rotated = cookies(await send('post', '/auth/refresh', {}, first).expect(200));
  const devices = (await send('get', '/auth/sessions', undefined, rotated).expect(200)).body;
  expect(devices.total).toBe(2);
  expect(devices.data.filter((d) => d.current)).toHaveLength(1);
  const current = devices.data.find((d) => d.current);
  expect(current.createdAt).toBe(before.data[0].createdAt);
  expect(current.lastUsedAt).toBe(now().toISOString());
  expect(current.approximateIp).toMatch(/\.x$/);
  expect(JSON.stringify(devices)).not.toMatch(/tokenHash|familyId|replacedByHash|127\.0\.0\.1/);
  const otherId = (await Session.findOne({ userId: other._id }))._id;
  await send('delete', `/auth/sessions/${otherId}`, {}, rotated).expect(404);
  await send('delete', '/auth/sessions/bad', {}, rotated).expect(400);
  await send('get', '/auth/sessions?limit=51', undefined, rotated).expect(400);
  await send('delete', '/auth/sessions', {}, rotated).expect(204);
  await send('get', '/auth/me', undefined, second).expect(401);
  await send('post', '/auth/refresh', {}, second).expect(401);
  await send('get', '/auth/me', undefined, `ebd_at=${otherSession.accessToken}`).expect(200);
  await send('delete', `/auth/sessions/${current._id}`, {}, rotated).expect(204);
  await send('get', '/auth/me', undefined, rotated).expect(401);
  expect(await Session.countDocuments({ userId: user._id, revokedAt: null })).toBe(0);
});
it('AUTH-11 password change revokes other sessions, preserves this session and sends mandatory email', async () => {
  const user = await makeUser({
    notificationPrefs: { booking: false, messages: false, reviews: false },
  });
  const current = cookies(await login()),
    other = cookies(await login());
  await send(
    'patch',
    '/auth/password',
    { currentPassword: 'bad', password: 'Changed!River602' },
    current,
  ).expect(401);
  await send(
    'patch',
    '/auth/password',
    { currentPassword: password, password: 'short' },
    current,
  ).expect(400);
  await send(
    'patch',
    '/auth/password',
    { currentPassword: password, password: 'mina!River602' },
    current,
  ).expect(400);
  await send(
    'patch',
    '/auth/password',
    { currentPassword: password, password: 'Changed!River602' },
    current,
  ).expect(200);
  await send('get', '/auth/me', undefined, current).expect(200);
  await send('get', '/auth/me', undefined, other).expect(401);
  await send('post', '/auth/refresh', {}, other).expect(401);
  expect(
    await bcrypt.compare(
      'Changed!River602',
      (await User.findById(user._id).select('+passwordHash')).passwordHash,
    ),
  ).toBe(true);
  expect(await DevEmail.countDocuments({ subject: 'Your password was changed' })).toBe(1);
});
it('admin recovery requires recent auth/reason, audits atomically, revokes every session/challenge and emails without exposing secrets', async () => {
  const target = await makeUser();
  const userCookie = cookies(await login()),
    setup = await enable(userCookie);
  const admin = await makeUser({ email: 'support@example.test', roles: ['guest', 'admin'] });
  const adminSession = await createSession(admin._id, {}, env),
    adminCookie = `ebd_at=${adminSession.accessToken}; ebd_rt=${adminSession.refreshToken}`;
  const path = `/admin/users/${target._id}/2fa`;
  await send('delete', path, { reason: 'Lost authenticator' }, userCookie).expect(403);
  await send('delete', path, { reason: 'Lost authenticator' }).expect(401);
  await send('delete', path, {}, adminCookie).expect(400);
  instant = new Date(instant.getTime() + 600000);
  await send('delete', path, { reason: 'Lost authenticator' }, adminCookie).expect(403);
  await send('post', '/auth/reauthentication', { password }, adminCookie).expect(200);
  // Issue after time travel so the reset must invalidate an otherwise unexpired challenge.
  const challenge = (await login()).body.challengeToken;
  const profile = (await send('get', `/admin/users/${target._id}`, undefined, adminCookie)).body;
  expect(profile.security).toEqual({ twoFactorEnabled: true, googleLinked: false });
  expect(JSON.stringify(profile)).not.toMatch(/secretEnc|backupCode|passwordHash|pendingSecret/);
  const fail = vi.spyOn(AuditLog, 'create').mockRejectedValueOnce(new Error('audit unavailable'));
  await send('delete', path, { reason: 'Lost authenticator' }, adminCookie).expect(500);
  fail.mockRestore();
  expect((await User.findById(target._id).select('+twoFactor')).twoFactor.enabled).toBe(true);
  await send('get', '/auth/me', undefined, userCookie).expect(200);
  await send('delete', path, { reason: 'Lost authenticator' }, adminCookie).expect(204);
  await send('get', '/auth/me', undefined, userCookie).expect(401);
  await send('post', '/auth/refresh', {}, userCookie).expect(401);
  await send('post', '/auth/login/2fa', {
    challengeToken: challenge,
    code: await totp(setup.secret),
  }).expect(401);
  const audit = await AuditLog.findOne({ action: 'user.two-factor.reset' }).lean();
  expect(audit).toMatchObject({
    reason: 'Lost authenticator',
    before: { twoFactorEnabled: true },
    after: { twoFactorEnabled: false, sessionsRevoked: 'all' },
  });
  expect(String(audit.actorId)).toBe(String(admin._id));
  expect(JSON.stringify(audit)).not.toMatch(/secretEnc|backupCode/);
  expect(
    await DevEmail.countDocuments({ subject: 'Two-factor authentication reset by support' }),
  ).toBe(1);
  await send('delete', path, { reason: 'Already reset' }, adminCookie).expect(409);
  await send(
    'delete',
    '/admin/users/ffffffffffffffffffffffff/2fa',
    { reason: 'Missing user' },
    adminCookie,
  ).expect(404);
  expect((await login()).body.user).toBeTruthy();
});
it('security endpoints reject anonymous access, unknown input, expired setup and rate-limit reauthentication', async () => {
  for (const path of ['/auth/security', '/auth/sessions']) await send('get', path).expect(401);
  await makeUser();
  const cookie = cookies(await login());
  await send('post', '/auth/2fa/setup', { userId: 'someone' }, cookie).expect(400);
  await send('post', '/auth/2fa/setup', {}, cookie).expect(201);
  instant = new Date(instant.getTime() + 600000);
  await send('post', '/auth/reauthentication', { password }, cookie).expect(200);
  await send('post', '/auth/2fa', { code: '000000' }, cookie).expect(409);
  await send('post', '/auth/2fa/backup-codes', {}, cookie).expect(409);
  await send('delete', '/auth/2fa', { password }, cookie).expect(409);
  for (let n = 0; n < 4; n++)
    await send('post', '/auth/reauthentication', { password: 'bad' }, cookie).expect(401);
  await send('post', '/auth/reauthentication', { password }, cookie).expect(429);
});
