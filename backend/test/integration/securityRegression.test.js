import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import request from 'supertest';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { createApp } from '../../app.js';
import { connectDatabase } from '../../db.js';
import { createLogger } from '../../config/logger.js';
import { createSession } from '../../services/sessionService.js';
import { setClock, resetClock } from '../../utils/clock.js';
import { fixtureId as id } from '../../seed/fixtures.js';
import { testEnv } from '../helpers.js';
import { Listing } from '../../models/Listing.js';
import { Booking } from '../../models/Booking.js';
import { User } from '../../models/User.js';
import { Session } from '../../models/Session.js';
import { Review } from '../../models/Review.js';
import { Report } from '../../models/Report.js';
import { Wishlist } from '../../models/Wishlist.js';
import { Conversation, Message, Notification } from '../../models/BookingCommunication.js';
import { QuickReply, ScheduledMessage } from '../../models/HostMessaging.js';
import { LedgerEntry } from '../../models/LedgerEntry.js';
import { ReservedNight } from '../../models/ReservedNight.js';
import { securityRoutes, validBodies, protectedFields, routePath } from '../securityCases.js';

const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
const instant = new Date('2028-06-01T12:00:00Z');
let close, cookies, draft, notification, session, report, message, conversation;
const send = (method, path, body = {}, who = 'other') => {
  const client = request(app);
  return client[method](`/api${path}`)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookies[who])
    .set('Idempotency-Key', 'security-regression')
    .send(body);
};
const b = id(70001),
  listing = id(1001),
  review = id(75002),
  wishlist = id(80001);
const cancellation = { version: 'a'.repeat(64), reason: 'Attempted foreign cancellation' };
const resources = [
  ['bookings', () => `/bookings/${b}`, ['get', 'patch', 'delete']],
  ['receipts', () => `/bookings/${b}/receipt`, ['get', 'patch', 'delete']],
  ['payments', () => `/payments/sim_${b}`, ['get', 'patch', 'delete']],
  ['conversations', () => `/conversations/${conversation._id}`, ['get', 'patch', 'delete']],
  [
    'messages',
    () => `/conversations/${conversation._id}/messages/${message._id}`,
    ['get', 'patch', 'delete'],
  ],
  [
    'wishlists',
    () => `/wishlists/${wishlist}`,
    ['get', 'patch', 'delete'],
    { name: 'Stolen collection' },
  ],
  ['notifications', () => `/notifications/${notification._id}`, ['get', 'patch', 'delete']],
  [
    'draft listings',
    () => `/listings/${draft._id}`,
    ['get', 'patch', 'delete'],
    { title: 'Stolen draft' },
  ],
  [
    'calendar',
    () => `/hosting/listings/${listing}/calendar?start=2028-07-01&end=2028-07-03`,
    ['get'],
  ],
  [
    'calendar',
    () => `/listings/${listing}/calendar`,
    ['put', 'delete'],
    { start: '2028-07-01', end: '2028-07-03', action: 'block' },
  ],
  [
    'reviews',
    () => `/bookings/${id(70003)}/reviews`,
    ['get', 'post', 'delete'],
    { ratings: { overall: 1 }, comment: 'A foreign review that must never be saved.' },
  ],
  ['reviews', () => `/reviews/${review}`, ['get', 'patch', 'delete']],
  ['sessions', () => `/auth/sessions/${session._id}`, ['get', 'patch', 'delete']],
  ['reports', () => `/reports/${report._id}`, ['get', 'patch', 'delete']],
  [
    'reports administration',
    () => `/admin/reports/${report._id}`,
    ['get', 'patch', 'delete'],
    { status: 'resolved', reason: 'Unauthorized change' },
  ],
  [
    'quick replies',
    () => `/hosting/quick-replies/${id(77001)}`,
    ['get', 'patch', 'delete'],
    { name: 'Stolen reply', body: 'Foreign content' },
  ],
  [
    'scheduled messages',
    () => `/hosting/scheduled-messages/${id(78001)}`,
    ['get', 'patch', 'delete'],
  ],
];
const transitions = [
  ['booking cancellation preview', 'get', () => `/bookings/${b}/cancellation`, {}],
  ['booking cancellation', 'post', () => `/bookings/${b}/cancellation`, cancellation],
  ['booking decision', 'post', () => `/bookings/${id(70005)}/decision`, { decision: 'accept' }],
  ['booking withdrawal', 'post', () => `/bookings/${id(70005)}/withdrawal`, {}],
  ['payment initiation', 'post', () => `/bookings/${b}/payment`, {}],
  [
    'payment confirmation',
    'post',
    () => `/payments/simulated/sim_${b}/confirmation`,
    { cardNumber: '4242424242424242' },
  ],
  ['messages read', 'get', () => `/conversations/${conversation._id}/messages`, {}],
  [
    'messages send',
    'post',
    () => `/conversations/${conversation._id}/messages`,
    { body: 'Unauthorized message' },
  ],
  ['conversation seen', 'post', () => `/conversations/${conversation._id}/read`, {}],
  [
    'notification seen',
    'post',
    () => '/notifications/read',
    () => ({ ids: [String(notification._id)] }),
  ],
  ['draft private read', 'get', () => `/hosting/listings/${draft._id}`, {}],
  ['draft publication', 'post', () => `/listings/${draft._id}/publication`, {}],
  ['draft unlisting', 'delete', () => `/listings/${draft._id}/publication`, {}],
  ['calendar token', 'post', () => `/listings/${listing}/calendar-token`, {}],
  ['guidebook read', 'get', () => `/hosting/listings/${listing}/guidebook`, {}],
  [
    'guidebook write',
    'put',
    () => `/listings/${listing}/guidebook`,
    { houseManual: 'Foreign guidebook' },
  ],
  [
    'review response',
    'post',
    () => `/reviews/${review}/response`,
    { text: 'Unauthorized response' },
  ],
  ['wishlist listing add', 'put', () => `/wishlists/${wishlist}/listings/${listing}`, {}],
  ['wishlist listing remove', 'delete', () => `/wishlists/${wishlist}/listings/${listing}`, {}],
  [
    'report creation with foreign booking',
    'post',
    () => '/reports',
    {
      targetType: 'listing',
      targetId: listing,
      bookingId: b,
      reason: 'other',
      details: 'A foreign private booking.',
    },
  ],
  [
    'report moderation',
    'post',
    () => `/admin/reports/${report._id}/moderation`,
    { action: 'apply', reason: 'Unauthorized moderation' },
  ],
  [
    'quick reply preview',
    'post',
    () => `/hosting/quick-replies/${id(77001)}/preview`,
    () => ({ conversationId: String(conversation._id) }),
  ],
];
const guardedModels = [
  Booking,
  Listing,
  Review,
  Report,
  Wishlist,
  Conversation,
  Message,
  Notification,
  QuickReply,
  ScheduledMessage,
  LedgerEntry,
  ReservedNight,
];
let original;
const snapshot = async () =>
  Promise.all(
    guardedModels.map(async (Model) =>
      JSON.stringify(await Model.find({}).sort({ _id: 1 }).lean()),
    ),
  );
beforeAll(async () => {
  setClock(() => instant);
  close = await connectDatabase(env, logger);
  cookies = {};
  for (const [name, uid] of [
    ['guest', 1],
    ['host', 2],
    ['admin', 3],
    ['other', 4],
  ])
    cookies[name] = `ebd_at=${(await createSession(id(uid), {}, env)).accessToken}`;
  draft = (
    await send('post', '/listings', { title: 'Owner-only security draft' }, 'host').expect(201)
  ).body;
  conversation = await Conversation.findOne({ listingId: listing, guestId: id(1) }).lean();
  message = await Message.findOne({ conversationId: conversation._id }).lean();
  notification = await Notification.findOne({ userId: id(1), readAt: null }).lean();
  session = await Session.findOne({ userId: id(1) }).lean();
  report = await Report.findOne({ reporterId: id(1) }).lean();
  for (const fixture of [draft, conversation, message, notification, session, report])
    expect(fixture?._id).toBeTruthy();
  expect(await Wishlist.exists({ _id: wishlist, userId: id(1) })).toBeTruthy();
  expect(await Review.exists({ _id: review, authorId: id(1) })).toBeTruthy();
  original = await snapshot();
});
afterAll(async () => {
  resetClock();
  await close?.();
});

describe('security regression: table-driven IDOR, user B against user A', () => {
  for (const [resource, path, methods, body = {}] of resources)
    for (const method of methods)
      it(`${resource}: foreign ${method.toUpperCase()} returns no data`, async () => {
        const response = await send(method, path(), method === 'delete' ? {} : body);
        expect([403, 404]).toContain(response.status);
        expect(Object.keys(response.body).sort()).toEqual(['code', 'error']);
      });
  for (const [name, method, path, body] of transitions)
    it(`${name}: foreign action returns no data`, async () => {
      const response = await send(method, path(), typeof body === 'function' ? body() : body);
      expect([403, 404]).toContain(response.status);
      expect(Object.keys(response.body).sort()).toEqual(['code', 'error']);
    });
  it('denied requests leave every protected resource and the owner session unchanged', async () => {
    expect(await snapshot()).toEqual(original);
    expect((await Session.findById(session._id)).revokedAt).toBeNull();
    await send('get', `/bookings/${b}`, {}, 'guest').expect(200);
    await send('get', `/bookings/${b}/receipt`, {}, 'guest').expect(200);
    await send('get', `/conversations/${conversation._id}`, {}, 'guest').expect(200);
    await send('get', `/wishlists/${wishlist}`, {}, 'guest').expect(200);
    await send('get', `/hosting/listings/${draft._id}`, {}, 'host').expect(200);
    await send('get', `/admin/reports/${report._id}`, {}, 'admin').expect(200);
  });
  it('a mixed notification batch is rejected atomically; duplicate owned IDs remain idempotent', async () => {
    const own = await Notification.create({
      userId: id(4),
      type: 'security_alert',
      title: 'Private notification',
      body: 'Owned by B',
      link: '/account',
    });
    await send('post', '/notifications/read', {
      ids: [String(own._id), String(notification._id)],
    }).expect(404);
    expect((await Notification.findById(own._id)).readAt).toBeUndefined();
    expect((await Notification.findById(notification._id)).readAt).toBeUndefined();
    expect(
      (
        await send('post', '/notifications/read', {
          ids: [String(own._id), String(own._id).toUpperCase(), String(own._id)],
        }).expect(200)
      ).body.updated,
    ).toBe(1);
    expect(
      (await send('post', '/notifications/read', { ids: [String(own._id)] }).expect(200)).body
        .updated,
    ).toBe(0);
  });
});

describe('security regression: HTTP write allowlists', () => {
  for (const route of securityRoutes.filter((r) => r.body && !['get', 'head'].includes(r.method)))
    it(`${route.method.toUpperCase()} ${route.path}: rejects a valid body plus protected fields before mutation`, async () => {
      const body = validBodies.get(route.body)?.body;
      expect(body).toBeDefined();
      // All endpoints reject at least ratingSummary or ledger; ignored price fields are checked below.
      const response = await send(
        route.method,
        routePath(route),
        { ...body, ...protectedFields },
        route.path.startsWith('/admin') ? 'admin' : 'host',
      );
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('VALIDATION_ERROR');
    });
  it('ignored listing ownership/status/rating fields and booking totals never reach persisted records', async () => {
    const changed = (
      await send(
        'patch',
        `/listings/${draft._id}`,
        {
          title: 'Allowed title',
          hostId: id(4),
          status: 'listed',
          ratingSummary: { avg: 5, count: 999 },
        },
        'host',
      ).expect(200)
    ).body;
    expect(changed.hostId).toBe(id(2));
    expect(changed.status).toBe('draft');
    const stored = await Listing.findById(draft._id).lean();
    expect(stored.ratingSummary?.count ?? 0).toBe(0);
    const booking = (
      await send(
        'post',
        '/bookings',
        {
          listingId: listing,
          checkIn: '2028-09-05',
          checkOut: '2028-09-08',
          adults: 1,
          total: 1,
          priceSnapshot: { total: 1 },
          guestId: id(4),
          hostId: id(4),
          status: 'confirmed',
          roles: ['admin'],
        },
        'guest',
      ).expect(201)
    ).body;
    const actual = await Booking.findById(booking._id).lean();
    expect(String(actual.guestId)).toBe(id(1));
    expect(String(actual.hostId)).toBe(id(2));
    expect(actual.status).toBe('pending_payment');
    expect(actual.priceSnapshot.total).toBeGreaterThan(1);
    expect(await LedgerEntry.countDocuments({ bookingId: actual._id })).toBe(0);
    expect((await User.findById(id(1))).roles).toEqual(['guest']);
  });
  it('multipart avatar and listing uploads reject protected text fields', async () => {
    const photo = new URL('../../../e2e/fixtures/hosting-1.webp', import.meta.url);
    for (const [method, route] of [
      ['put', '/users/me/avatar'],
      ['post', `/listings/${draft._id}/photos`],
    ]) {
      const client = request(app);
      const response = await client[method](`/api${route}`)
        .set('Origin', env.APP_URL)
        .set('Cookie', cookies.host)
        .field('roles', '["admin"]')
        .field('hostId', id(4))
        .field('status', 'listed')
        .field('ratingSummary', '{"avg":5,"count":999}')
        .field('amount', '1')
        .field('total', '1')
        .attach('photo', fileURLToPath(photo));
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('INVALID_PHOTO');
    }
    const host = await User.findById(id(2)).lean(),
      owned = await Listing.findById(draft._id).lean();
    expect(host.roles).toEqual(['guest', 'host']);
    expect(String(owned.hostId)).toBe(id(2));
    expect(owned.status).toBe('draft');
    expect(owned.ratingSummary?.count ?? 0).toBe(0);
    expect(
      await LedgerEntry.countDocuments({ bookingId: new mongoose.Types.ObjectId(draft._id) }),
    ).toBe(0);
  });
});

// The same disposable session must protect browser and course clients identically.
describe.each(['cookie', 'bearer'])('session boundaries over %s', (transport) => {
  const authenticate = (operation, token) =>
    transport === 'bearer'
      ? operation.set('Authorization', `Bearer ${token}`)
      : operation.set('Cookie', `ebd_at=${token}`).set('Origin', env.APP_URL);
  it('exposes the account’s own records, rejects foreign records and honours revocation', async () => {
    const { accessToken } = await createSession(id(4), {}, env);
    const me = await authenticate(request(app).get('/api/auth/me'), accessToken).expect(200);
    expect(String(me.body.user._id)).toBe(id(4));
    const foreign = await authenticate(request(app).get(`/api/wishlists/${wishlist}`), accessToken);
    expect([403, 404]).toContain(foreign.status);
    expect(Object.keys(foreign.body).sort()).toEqual(['code', 'error']);
    await authenticate(request(app).post('/api/auth/logout'), accessToken).send({}).expect(204);
    for (const headers of [
      { Authorization: `Bearer ${accessToken}` },
      { Cookie: `ebd_at=${accessToken}` },
    ])
      await request(app).get('/api/auth/me').set(headers).expect(401);
  });
  it('checks strict types and rejects reserved and privileged fields without modifying the owner', async () => {
    const { accessToken } = await createSession(id(4), {}, env);
    const prior = await User.findById(id(4)).select('bio roles status').lean();
    for (const input of [
      { bio: { $comment: 'fixture annotation' } },
      { bio: 'A profile edit', roles: ['admin'] },
    ])
      await authenticate(request(app).patch('/api/users/me'), accessToken).send(input).expect(400);
    expect(await User.findById(id(4)).select('bio roles status').lean()).toEqual(prior);
  });
});
