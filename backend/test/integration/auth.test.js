import { beforeAll, afterAll, beforeEach, it, expect } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createApp } from '../../app.js';
import { connectDatabase } from '../../db.js';
import { createLogger } from '../../config/logger.js';
import { testEnv, productionSource } from '../helpers.js';
import { User } from '../../models/User.js';
import { Session } from '../../models/Session.js';
import { AuthToken } from '../../models/AuthToken.js';
import { DevEmail } from '../../models/DevEmail.js';
import { setClock, resetClock, now } from '../../utils/clock.js';
import { hashToken } from '../../utils/authCrypto.js';
import { auth, requireRole, requireVerified } from '../../middleware/auth.js';
import { errorHandler } from '../../middleware/errorHandler.js';
import { createEmailProvider } from '../../providers/email/index.js';
import { emailTemplate } from '../../providers/email/template.js';
import { storeDevEmail, sendEmail } from '../../services/emailService.js';
import { migrateLegacyPasswords } from '../../services/passwordMigration.js';
const env = testEnv();
const logger = createLogger(env);
let app, close, instant, passwordHash;
const password = 'Compass!River602';
const signup = { name: 'Mina Guest', email: 'mina@example.test', password };
const cookie = (res) => res.headers['set-cookie'].map((value) => value.split(';')[0]).join('; ');
const rawCookie = (res, name) =>
  res.headers['set-cookie']
    .find((value) => value.startsWith(`${name}=`))
    .split(';')[0]
    .slice(name.length + 1);
const post = (path, body = {}, cookies) => {
  const req = request(app).post(`/api/auth/${path}`).set('Origin', env.APP_URL);
  if (cookies) req.set('Cookie', cookies);
  return req.send(body);
};
const token = async (type) => {
  const mail = await DevEmail.findOne({
    subject: type === 'verify_email' ? 'Verify your email' : 'Reset your password',
  })
    .sort({ createdAt: -1, _id: -1 })
    .lean();
  return mail.text.match(/token=([a-f\d]{64})/)[1];
};
const user = async (overrides = {}) =>
  User.create({
    ...signup,
    firstName: 'Mina',
    lastName: 'Guest',
    password: passwordHash,
    emailVerifiedAt: now(),
    ...overrides,
  });
beforeAll(async () => {
  close = await connectDatabase(env, logger);
  passwordHash = await bcrypt.hash(password, 12);
});
afterAll(async () => {
  resetClock();
  await close?.();
});
beforeEach(async () => {
  instant = new Date('2028-06-01T12:00:00Z');
  setClock(() => instant);
  app = createApp({ env, logger });
  await Promise.all([
    User.deleteMany({ email: signup.email }),
    Session.deleteMany({}),
    AuthToken.deleteMany({}),
    DevEmail.deleteMany({}),
  ]);
});
it('AUTH-1 returns a 201 session JWT and safe user on creation; duplicates send only an owner notice', async () => {
  const fresh = await request(app).post('/api/auth/register').send(signup).expect(201);
  const duplicate = await post('register', signup).expect(202);
  expect(fresh.body.user).toMatchObject({ name: signup.name, email: signup.email });
  expect(fresh.body.user).not.toHaveProperty('password');
  const claims = jwt.verify(fresh.body.token, env.JWT_SECRET, {
    clockTimestamp: Math.floor(now().getTime() / 1000),
  });
  expect(claims.sub).toBe(fresh.body.user._id);
  await request(app)
    .get('/api/auth/me')
    .set('Authorization', 'Bearer ' + fresh.body.token)
    .expect(200, { user: fresh.body.user });
  expect(duplicate.body).toEqual({ message: 'Check your inbox to finish signing up' });
  expect(await Session.countDocuments()).toBe(1);
  expect(fresh.headers['set-cookie']).toBeUndefined();
  expect(duplicate.headers['set-cookie']).toBeUndefined();
  const created = await User.findOne({ email: signup.email }).select('+password');
  expect(created.roles).toEqual(['guest']);
  expect(created.emailVerifiedAt).toBeUndefined();
  expect(bcrypt.getRounds(created.password)).toBe(12);
  expect(await bcrypt.compare(password, created.password)).toBe(true);
  expect(await DevEmail.countDocuments()).toBe(2);
  expect(
    await DevEmail.exists({ subject: 'Someone tried to sign up with your email' }),
  ).toBeTruthy();
  const value = await token('verify_email');
  const record = await AuthToken.findOne({ tokenHash: hashToken(value) }).lean();
  expect(record.expiresAt - now()).toBe(24 * 3600000);
  expect(JSON.stringify(record)).not.toContain(value);
});
it.each(['short', 'Password123', 'MINA-is-in-this-password', '🌊'.repeat(19)])(
  'AUTH-1 rejects weak/byte-limit/local-part password %s',
  async (password) => {
    await post('register', { ...signup, password }).expect(400);
  },
);
it('accepts a single name and gives both token transports the same revocable session', async () => {
  const registration = await request(app)
    .post('/api/auth/register')
    .send({ ...signup, name: 'Mina' })
    .expect(201);
  expect(registration.body.user.name).toBe('Mina');
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: signup.email, password })
    .expect(200);
  const bearer = 'Bearer ' + login.body.token;
  expect(login.body.token).toBe(rawCookie(login, 'ebd_at'));
  const both = () => request(app).post('/api/auth/logout').set('Cookie', cookie(login));
  await both().set('Authorization', 'invalid').expect(401);
  await both().expect(403);
  await request(app)
    .post('/api/auth/refresh')
    .set('Cookie', cookie(login))
    .set('Authorization', bearer)
    .expect(403);
  await both().set('Authorization', bearer).expect(204);
  await request(app).get('/api/auth/me').set('Authorization', bearer).expect(401);
  await request(app).get('/api/auth/me').set('Cookie', cookie(login)).expect(401);
});
it('preserves existing bcrypt hashes on repeated password-field migrations', async () => {
  const account = await user();
  await User.collection.updateOne({ _id: account._id }, { $rename: { password: 'passwordHash' } });
  await migrateLegacyPasswords();
  await migrateLegacyPasswords();
  const stored = await User.collection.findOne({ _id: account._id });
  expect(stored.password).toBe(passwordHash);
  expect(stored).not.toHaveProperty('passwordHash');
  expect((await User.findById(account._id)).password).toBeUndefined();
  expect((await User.findById(account._id).select('+password')).toJSON()).not.toHaveProperty(
    'password',
  );
  await post('login', { email: signup.email, password }).expect(200);
});
it('strict auth validation blocks roles, operator injection and malformed tokens', async () => {
  await post('register', { ...signup, roles: ['admin'] }).expect(400);
  await post('login', { email: { $ne: null }, password }).expect(400);
  await post('email-verification/confirmation', { token: 'bad' }).expect(400);
  await post('register', { ...signup, name: '' }).expect(400);
});
it('AUTH-2 incorrect and missing credentials are identical; five failures lock and clock expiry unlocks', async () => {
  await user();
  const unknown = await post('login', { email: 'absent@example.test', password }).expect(401);
  for (let i = 0; i < 4; i++)
    expect(
      (await post('login', { email: signup.email, password: 'wrong' }).expect(401)).body,
    ).toEqual(unknown.body);
  const locked = await post('login', { email: signup.email, password: 'wrong' }).expect(429);
  expect(locked.body).toMatchObject({ code: 'ACCOUNT_LOCKED', retryAfter: 900 });
  expect(locked.headers['retry-after']).toBe('900');
  await post('login', { email: signup.email, password }).expect(429);
  instant = new Date(instant.getTime() + 900000);
  await post('login', { email: signup.email, password }).expect(200);
});
it('AUTH-2 successful login resets consecutive failures; IP limit is ten attempts/minute', async () => {
  await user();
  for (let i = 0; i < 4; i++)
    await post('login', { email: signup.email, password: 'wrong' }).expect(401);
  await post('login', { email: signup.email, password }).expect(200);
  for (let i = 0; i < 4; i++)
    await post('login', { email: signup.email, password: 'wrong' }).expect(401);
  await post('login', { email: signup.email, password }).expect(200);
  expect((await post('login', { email: signup.email, password }).expect(429)).body.code).toBe(
    'RATE_LIMITED',
  );
  instant = new Date(instant.getTime() + 60000);
  await post('login', { email: signup.email, password }).expect(200);
});
it('AUTH-3 me DTO and User transform hide secrets; logout immediately rejects old access and refresh', async () => {
  const account = await user({
    avatar: { url: 'https://example.test/a.jpg', publicId: 'private' },
    twoFactor: { secretEnc: 'private', backupCodeHashes: ['private'] },
  });
  const response = await post('login', { email: signup.email, password }).expect(200);
  const cookies = cookie(response);
  expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/);
  expect(response.headers['set-cookie'][1]).toContain('Path=/api/auth');
  const safe = (await request(app).get('/api/auth/me').set('Cookie', cookies).expect(200)).body;
  for (const key of [
    'password',
    'passwordHash',
    'tokenHash',
    'secretEnc',
    'backupCodeHashes',
    'googleId',
    'failedLogins',
    'publicId',
  ])
    expect(JSON.stringify(safe)).not.toContain(key);
  expect(account.toJSON().avatar).toEqual({ url: 'https://example.test/a.jpg' });
  const out = await post('logout', {}, cookies).expect(204);
  expect(out.headers['set-cookie']).toHaveLength(2);
  expect(
    (await request(app).get('/api/auth/me').set('Cookie', cookies).expect(401)).body.code,
  ).toBe('SESSION_REVOKED');
  await post('refresh', {}, cookies).expect(401);
});
it('AUTH-4 rotation is sliding, keeps family/authenticatedAt, old access stays valid, reuse revokes all descendants', async () => {
  await user();
  const login = await post('login', { email: signup.email, password }).expect(200);
  const original = await Session.findOne().lean();
  instant = new Date(instant.getTime() + 600000);
  const rotated = await post('refresh', {}, cookie(login)).expect(200);
  expect(rawCookie(rotated, 'ebd_rt')).not.toBe(rawCookie(login, 'ebd_rt'));
  await request(app).get('/api/auth/me').set('Cookie', cookie(login)).expect(200);
  const active = await Session.findOne({ revokedAt: null }).lean();
  expect(active.familyId).toBe(original.familyId);
  expect(active.authenticatedAt).toEqual(original.authenticatedAt);
  expect(active.expiresAt - now()).toBe(30 * 86400000);
  expect((await post('refresh', {}, cookie(login)).expect(401)).body.code).toBe('REFRESH_REUSE');
  await request(app).get('/api/auth/me').set('Cookie', cookie(rotated)).expect(401);
  await post('refresh', {}, cookie(rotated)).expect(401);
  expect(await DevEmail.exists({ subject: 'Security alert: session revoked' })).toBeTruthy();
});
it('concurrent refresh has one winner then strict reuse revokes its family', async () => {
  await user();
  const login = await post('login', { email: signup.email, password });
  const results = await Promise.all([
    post('refresh', {}, cookie(login)),
    post('refresh', {}, cookie(login)),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
  expect(await Session.countDocuments({ revokedAt: null })).toBe(0);
});
it('access expires at 15 minutes and refresh expires at 30 days; malformed JWT/refresh rejected', async () => {
  await user();
  const login = await post('login', { email: signup.email, password });
  instant = new Date(instant.getTime() + 900000);
  expect(
    (await request(app).get('/api/auth/me').set('Cookie', cookie(login)).expect(401)).body.code,
  ).toBe('TOKEN_EXPIRED');
  instant = new Date(instant.getTime() + 30 * 86400000);
  await post('refresh', {}, cookie(login)).expect(401);
  await post('refresh', {}, 'ebd_rt=bad').expect(401);
  await request(app).get('/api/auth/me').set('Cookie', 'ebd_at=bad').expect(401);
  const malformed = jwt.sign({ sub: 'bad', sid: 'family' }, env.JWT_SECRET, {
    issuer: 'ebd-bnb',
    audience: 'ebd-browser',
  });
  await request(app).get('/api/auth/me').set('Cookie', `ebd_at=${malformed}`).expect(401);
});
it('AUTH-5 verification signs in and is single-use, including concurrent confirmations', async () => {
  await post('register', signup);
  const value = await token('verify_email');
  const results = await Promise.all([
    post('email-verification/confirmation', { token: value }),
    post('email-verification/confirmation', { token: value }),
  ]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
  const confirmed = results.find((r) => r.status === 200);
  expect(confirmed.body.user.emailVerifiedAt).toBe(now().toISOString());
  await request(app).get('/api/auth/me').set('Cookie', cookie(confirmed)).expect(200);
  await post('email-verification', {}, cookie(confirmed)).expect(409);
});
it('AUTH-5 verification expires at 24 hours', async () => {
  await post('register', signup);
  const value = await token('verify_email');
  instant = new Date(instant.getTime() + 24 * 3600000);
  expect(
    (await post('email-verification/confirmation', { token: value }).expect(400)).body.code,
  ).toBe('INVALID_TOKEN');
});
it('unverified password login works; resend enforces cooldown, 3/hour, invalidates older links', async () => {
  await post('register', signup);
  const old = await token('verify_email');
  const login = await post('login', { email: signup.email, password });
  const cookies = cookie(login);
  expect(login.body.user.emailVerifiedAt).toBeUndefined();
  await post('email-verification', {}, cookies).expect(429);
  for (let i = 0; i < 3; i++) {
    instant = new Date(instant.getTime() + 60000);
    expect((await post('email-verification', {}, cookies).expect(200)).body.retryAfter).toBe(60);
  }
  instant = new Date(instant.getTime() + 60000);
  expect((await post('email-verification', {}, cookies).expect(429)).body.code).toBe(
    'VERIFICATION_RATE_LIMIT',
  );
  await post('email-verification/confirmation', { token: old }).expect(400);
  instant = new Date(instant.getTime() + 3600000);
  const fresh = await post('refresh', {}, cookies);
  await post('email-verification', {}, cookie(fresh)).expect(200);
});
it('AUTH-6 reset request conceals existence and limits five requests/hour/IP', async () => {
  await user();
  const existing = await post('password-reset', { email: signup.email }).expect(200);
  const missing = await post('password-reset', { email: 'unknown@example.test' }).expect(200);
  expect(existing.body).toEqual(missing.body);
  expect(existing.headers['set-cookie']).toBeUndefined();
  for (let i = 0; i < 3; i++)
    await post('password-reset', { email: 'unknown@example.test' }).expect(200);
  expect((await post('password-reset', { email: signup.email }).expect(429)).body.retryAfter).toBe(
    3600,
  );
});
it('AUTH-6 reset revokes all sessions/tokens, sends confirmation, is single-use and accepts new password', async () => {
  await user();
  const first = await post('login', { email: signup.email, password });
  const second = await post('login', { email: signup.email, password });
  await post('password-reset', { email: signup.email });
  const value = await token('reset_password');
  const record = await AuthToken.findOne({ tokenHash: hashToken(value) });
  expect(record.expiresAt - now()).toBe(1800000);
  await post('password-reset/confirmation', { token: value, password: 'New!Sunrise602' }).expect(
    200,
  );
  await post('password-reset/confirmation', { token: value, password: 'New!Sunrise602' }).expect(
    400,
  );
  for (const session of [first, second]) {
    await request(app).get('/api/auth/me').set('Cookie', cookie(session)).expect(401);
    await post('refresh', {}, cookie(session)).expect(401);
  }
  await post('login', { email: signup.email, password }).expect(401);
  await post('login', { email: signup.email, password: 'New!Sunrise602' }).expect(200);
  expect(await DevEmail.exists({ subject: 'Your password was reset' })).toBeTruthy();
});
it('reset expired at exactly 30 minutes; email-local-part validation does not consume valid token', async () => {
  await user();
  await post('password-reset', { email: signup.email });
  const value = await token('reset_password');
  await post('password-reset/confirmation', { token: value, password: 'Mina!LongPassword' }).expect(
    400,
  );
  expect((await AuthToken.findOne({ tokenHash: hashToken(value) })).usedAt).toBeUndefined();
  instant = new Date(instant.getTime() + 1800000);
  await post('password-reset/confirmation', { token: value, password: 'New!Sunrise602' }).expect(
    400,
  );
});
it('AUTH-7 middleware checks current user status, verified email and exact roles', async () => {
  const account = await user({ emailVerifiedAt: undefined });
  const login = await post('login', { email: signup.email, password });
  const cookies = cookie(login);
  const fixture = express();
  fixture.locals.env = env;
  fixture.use(cookieParser());
  fixture.get('/verified', auth, requireVerified, (_req, res) => res.sendStatus(200));
  fixture.get('/admin', auth, requireRole('admin'), (_req, res) => res.sendStatus(200));
  fixture.use(errorHandler);
  await request(fixture).get('/admin').expect(401);
  await request(fixture).get('/admin').set('Cookie', cookies).expect(403);
  await request(fixture).get('/verified').set('Cookie', cookies).expect(403);
  await User.updateOne({ _id: account._id }, { emailVerifiedAt: now(), roles: ['guest', 'admin'] });
  await request(fixture).get('/admin').set('Cookie', cookies).expect(200);
  await request(fixture).get('/verified').set('Cookie', cookies).expect(200);
  await User.updateOne({ _id: account._id }, { status: 'suspended' });
  await request(app).get('/api/auth/me').set('Cookie', cookies).expect(403);
  await post('login', { email: signup.email, password }).expect(403);
  await post('refresh', {}, cookies).expect(403);
  await User.updateOne({ _id: account._id }, { status: 'deleted' });
  await request(app).get('/api/auth/me').set('Cookie', cookies).expect(401);
});
it('missing/bad origins block cookie mutations and refresh; public operations validate their explicit inputs', async () => {
  await user();
  const login = await post('login', { email: signup.email, password });
  for (const path of [
    'register',
    'login',
    'refresh',
    'logout',
    'email-verification',
    'password-reset',
    'password-reset/confirmation',
    'email-verification/confirmation',
  ])
    for (const origin of [undefined, 'https://evil.example']) {
      const req = request(app).post(`/api/auth/${path}`).set('Cookie', cookie(login));
      if (origin) req.set('Origin', origin);
      const result = await req.send({});
      const needsCookie = ['refresh', 'logout', 'email-verification'].includes(path);
      expect(result.status).toBe(needsCookie ? 403 : 400);
      expect(result.body.code).toBe(needsCookie ? 'BAD_ORIGIN' : 'VALIDATION_ERROR');
    }
});
it('AUTH-13 session indexes exist; every authenticated request performs one indexed family lookup', async () => {
  await user();
  const login = await post('login', { email: signup.email, password });
  const indexes = await Session.collection.indexes();
  expect(indexes.some(({ key }) => key.familyId === 1 && key.revokedAt === 1)).toBe(true);
  expect(indexes.find(({ key }) => key.expiresAt && !key.familyId).expireAfterSeconds).toBe(0);
  const plan = await Session.findOne({
    familyId: (await Session.findOne()).familyId,
    revokedAt: null,
  }).explain('executionStats');
  expect(JSON.stringify(plan.queryPlanner.winningPlan)).toContain('IXSCAN');
  const { vi } = await import('vitest');
  const lookup = vi.spyOn(Session, 'findOneAndUpdate');
  await request(app).get('/api/auth/me').set('Cookie', cookie(login)).expect(200);
  expect(lookup).toHaveBeenCalledTimes(1);
  lookup.mockRestore();
});
it('PLT-2 dev mailbox paginates; production API is 404 and cookies are secure', async () => {
  await post('register', signup);
  const mail = (await request(app).get('/api/dev/mail?limit=1').expect(200)).body;
  expect(mail).toMatchObject({ page: 1, limit: 1, total: 1 });
  expect(mail.data[0].html).toContain('Verify email');
  await request(app).get('/api/dev/mail?limit=51').expect(400);
  const production = testEnv(productionSource);
  app = createApp({ env: production, logger, emailTransport: { sendMail: async () => ({}) } });
  const login = await request(app)
    .post('/api/auth/login')
    .set('Origin', production.APP_URL)
    .send({ email: signup.email, password })
    .expect(200);
  expect(login.headers['set-cookie'].every((value) => value.includes('Secure'))).toBe(true);
  await request(app).get('/api/dev/mail').expect(404);
});
it('email adapter delivers SMTP with text/HTML and escapes input; fallback is forbidden in production', async () => {
  let delivered;
  const provider = createEmailProvider(testEnv(productionSource), {
    transport: {
      sendMail: async (value) => {
        delivered = value;
      },
    },
  });
  const content = emailTemplate({
    subject: '<script>alert(1)</script>',
    message: 'Hello <Mina>',
    link: env.APP_URL + '/verify-email?token=abc',
    action: 'Verify',
  });
  await provider.send({ to: signup.email, ...content });
  expect(delivered.from).toBe(productionSource.EMAIL_FROM);
  expect(delivered.html).not.toContain('<script>');
  expect(delivered.text).toContain('Hello <Mina>');
  expect(delivered.disableUrlAccess).toBe(true);
  expect(() =>
    createEmailProvider({ NODE_ENV: 'production' }, { storeEmail: storeDevEmail }),
  ).toThrow();
  let logged;
  await sendEmail(
    {
      email: {
        send: async () => {
          throw new Error('secret');
        },
      },
      logger: {
        error: (value) => {
          logged = value;
        },
      },
    },
    signup.email,
    content,
  );
  expect(logged).toEqual({ code: 'EMAIL_DELIVERY_FAILED' });
});

it('completes production signup and verification through mocked Brevo HTTP without a dev mailbox', async () => {
  const delivered = [];
  const production = testEnv({
    ...productionSource,
    BREVO_API_KEY: 'brevo-fixture-key',
    SMTP_HOST: '',
    SMTP_USER: '',
    SMTP_PASS: '',
  });
  app = createApp({
    env: production,
    logger,
    emailFetch: async (url, options) => {
      expect(url).toBe('https://api.brevo.com/v3/smtp/email');
      expect(options.headers['api-key']).toBe('brevo-fixture-key');
      delivered.push(JSON.parse(options.body));
      return new Response(JSON.stringify({ messageId: 'brevo-fixture-message' }), { status: 201 });
    },
  });
  await request(app)
    .post('/api/auth/register')
    .set('Origin', production.APP_URL)
    .send({ ...signup, name: '<Mina>' })
    .expect(201);
  expect(delivered).toHaveLength(1);
  expect(delivered[0].sender.email).toBe(production.EMAIL_FROM);
  expect(delivered[0].to).toEqual([{ email: signup.email }]);
  expect(delivered[0].htmlContent).not.toContain('<Mina>');
  expect(delivered[0].textContent).toContain(production.APP_URL + '/verify-email');
  const token = delivered[0].textContent.match(/token=([a-f0-9]{64})/)[1];
  const verified = await request(app)
    .post('/api/auth/email-verification/confirmation')
    .set('Origin', production.APP_URL)
    .send({ token })
    .expect(200);
  expect(verified.body.user.emailVerifiedAt).toBeTruthy();
  expect(verified.headers['set-cookie'].every((value) => value.includes('Secure'))).toBe(true);
  expect(await DevEmail.countDocuments()).toBe(0);
  await request(app).get('/api/dev/mail').expect(404);
  const config = await request(app).get('/api/config').expect(200);
  expect(config.body.features).toMatchObject({ brevo: true, smtp: false });
  expect(JSON.stringify(config.body)).not.toContain('brevo-fixture-key');
});
