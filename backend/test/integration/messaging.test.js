import { beforeAll, afterAll, it, expect, vi } from 'vitest';
import { createServer } from 'node:http';
import { io as socketClient } from 'socket.io-client';
import request from 'supertest';
import { createApp } from '../../app.js';
import { attachSockets } from '../../sockets/index.js';
import { connectDatabase } from '../../db.js';
import { createLogger } from '../../config/logger.js';
import { createSession } from '../../services/sessionService.js';
import { Conversation, Message, Notification } from '../../models/BookingCommunication.js';
import { Booking } from '../../models/Booking.js';
import { User } from '../../models/User.js';
import { DevEmail } from '../../models/DevEmail.js';
import { fixtureId } from '../../seed/fixtures.js';
import { setClock, resetClock } from '../../utils/clock.js';
import { socketReady, testEnv } from '../helpers.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close, server, io, url, cookies, conversationId, pendingId;
let instant = new Date('2028-06-01T12:00:00Z');
const ids = { guest: fixtureId(1), host: fixtureId(2), other: fixtureId(4), admin: fixtureId(3) };
async function credentials() {
  cookies = {};
  for (const [name, id] of Object.entries({ ...ids, pending: pendingId }))
    cookies[name] = 'ebd_at=' + (await createSession(id, {}, env)).accessToken;
}
function send(method, path, body = {}, who = 'guest', target = app) {
  const agent = request(target);
  return agent[method]('/api' + path)
    .set('Origin', env.APP_URL)
    .set('Cookie', cookies[who] ?? '')
    .send(body);
}
const once = (socket, event) => new Promise((resolve) => socket.once(event, resolve));
function connect(who) {
  const socket = socketClient(url, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { Origin: env.APP_URL, Cookie: cookies[who] ?? '' },
  });
  return socketReady(socket);
}
beforeAll(async () => {
  setClock(() => instant);
  close = await connectDatabase(env, logger);
  pendingId = (
    await User.create({ firstName: 'Pending', lastName: 'Reader', email: 'pending@messaging.test' })
  )._id;
  await credentials();
  server = createServer(app);
  io = attachSockets(server, app.locals);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  url = 'http://127.0.0.1:' + server.address().port;
});
afterAll(async () => {
  vi.restoreAllMocks();
  await new Promise((resolve) => io.close(resolve));
  resetClock();
  await close?.();
});
it('verified contact-host creates one relationship, masks before storage, and enforces participant/privacy boundaries', async () => {
  const input = {
    listingId: fixtureId(1004),
    message: 'Hello, is the terrace private? Contact nour@example.test or +49 30 12345678.',
  };
  for (const who of ['visitor', 'pending'])
    await send('post', '/conversations', input, who).expect(who === 'visitor' ? 401 : 403);
  await send('post', '/conversations', input, 'host').expect(403);
  await send('post', '/conversations', { ...input, listingId: fixtureId(999999) }).expect(404);
  await send('post', '/conversations', { ...input, listingId: 'bad' }).expect(400);
  await send('post', '/conversations', { ...input, hostId: ids.other }).expect(400);
  const results = await Promise.all([
    send('post', '/conversations', input),
    send('post', '/conversations', input),
  ]);
  expect(results.map((r) => r.status)).toEqual([201, 201]);
  conversationId = results[0].body._id;
  expect(results[1].body._id).toBe(conversationId);
  const detail = (await send('get', '/conversations/' + conversationId).expect(200)).body;
  expect(detail).toMatchObject({ viewerRole: 'guest', booking: null, contactAllowed: false });
  expect(detail.lastMessagePreview).toContain('[hidden until booking is confirmed]');
  expect(JSON.stringify(detail)).not.toMatch(
    /nour@example|12345678|password(?:Hash)?|lastMessageEmailAt|notificationPrefs/,
  );
  expect((await send('get', '/conversations?limit=1').expect(200)).body).toMatchObject({
    page: 1,
    limit: 1,
  });
  for (const who of ['other', 'admin']) {
    for (const suffix of ['', '/messages'])
      await send('get', '/conversations/' + conversationId + suffix, {}, who).expect(403);
    await send('post', '/conversations/' + conversationId + '/read', {}, who).expect(403);
  }
  await send('post', '/conversations/' + conversationId + '/messages', {
    body: 'x@x.co '.repeat(200),
  }).expect(400);
  await send('get', '/conversations/bad').expect(400);
  await send('get', '/conversations/' + fixtureId(999999)).expect(404);
  expect(
    (await Message.find({ conversationId })).every((m) => !m.body.includes('nour@example')),
  ).toBe(true);
});
it('socket rooms reject nonparticipants, deliver messages to both users and synchronize read receipts across tabs', async () => {
  const [guest, host, hostTab, other] = await Promise.all(
    ['guest', 'host', 'host', 'other'].map(connect),
  );
  try {
    expect(await other.emitWithAck('conversation:join', conversationId)).toMatchObject({
      status: 403,
    });
    expect(await other.emitWithAck('conversation:join', 'bad')).toMatchObject({ status: 400 });
    expect(await host.emitWithAck('conversation:join', conversationId)).toEqual({ joined: true });
    expect(io.sockets.adapter.rooms.get('conversation:' + conversationId)?.size).toBe(1);
    const foreign = [];
    other.on('message:new', (event) => foreign.push(event));
    const received = [guest, host, hostTab].map((s) => once(s, 'message:new'));
    const emailCount = await DevEmail.countDocuments();
    const sent = (
      await send('post', '/conversations/' + conversationId + '/messages', {
        body: 'I will arrive at 16:00. My email is private@example.test.',
      }).expect(201)
    ).body;
    for (const message of await Promise.all(received)) {
      expect(message._id).toBe(sent._id);
      expect(message.body).not.toContain('private@example');
    }
    expect(foreign).toEqual([]);
    expect(await DevEmail.countDocuments()).toBe(emailCount);
    const read = once(guest, 'conversation:read'),
      counts = once(hostTab, 'unread:counts');
    await send('post', '/conversations/' + conversationId + '/read', {}, 'host').expect(200);
    expect(await read).toMatchObject({ conversationId, readerId: ids.host });
    expect(await counts).toEqual({ refresh: true });
    expect((await Message.findById(sent._id)).readAt).toEqual(instant);
    expect((await Conversation.findById(conversationId)).unread.host).toBe(0);
    expect(
      await Notification.countDocuments({
        conversationId,
        userId: ids.host,
        type: 'new_message',
        readAt: null,
      }),
    ).toBe(0);
    host.emit('conversation:leave', conversationId);
  } finally {
    [guest, host, hostTab, other].forEach((s) => s.close());
  }
});
it('offline message email uses a durable per-recipient fifteen-minute claim, including concurrent sends and app restart', async () => {
  await Conversation.updateOne({ _id: conversationId }, { $unset: { lastMessageEmailAt: 1 } });
  const before = await DevEmail.countDocuments();
  await Promise.all(
    Array.from({ length: 4 }, (_, index) =>
      send('post', '/conversations/' + conversationId + '/messages', {
        body: 'Offline question ' + index + ': nour@example.test',
      }).expect(201),
    ),
  );
  expect(await DevEmail.countDocuments()).toBe(before + 1);
  const email = await DevEmail.findOne().sort({ createdAt: -1, _id: -1 }).lean();
  expect(email.text).toContain('[hidden until booking is confirmed]');
  expect(email.html).not.toContain('nour@example.test');
  const restarted = createApp({ env, logger });
  instant = new Date(instant.getTime() + 15 * 60000 - 1);
  await credentials();
  await send(
    'post',
    '/conversations/' + conversationId + '/messages',
    { body: 'Still inside the throttle' },
    'guest',
    restarted,
  ).expect(201);
  expect(await DevEmail.countDocuments()).toBe(before + 1);
  instant = new Date(instant.getTime() + 1);
  await send(
    'post',
    '/conversations/' + conversationId + '/messages',
    { body: 'At the exact boundary' },
    'guest',
    restarted,
  ).expect(201);
  expect(await DevEmail.countDocuments()).toBe(before + 2);
  expect((await Conversation.findById(conversationId)).lastMessageEmailAt.host).toEqual(instant);
});
it('completed relationships allow new contacts, earlier masked text stays masked, and active booking context wins over later historical activity', async () => {
  const confirmed = await Booking.findById(fixtureId(70001)).lean();
  const active = (
    await Conversation.findOne({ listingId: confirmed.listingId, guestId: ids.guest })
  )._id;
  expect((await send('get', '/conversations/' + active).expect(200)).body.booking._id).toBe(
    String(confirmed._id),
  );
  const completed = await Conversation.findOne({ listingId: fixtureId(1002), guestId: ids.guest });
  expect(
    (
      await send('post', '/conversations/' + completed._id + '/messages', {
        body: 'Thanks! nour@example.test',
      }).expect(201)
    ).body.body,
  ).toContain('nour@example.test');
  await Booking.create({
    ...confirmed,
    _id: fixtureId(79001),
    code: 'EBD-MSGTEST',
    listingId: fixtureId(1004),
  });
  expect(
    (await send('get', '/conversations/' + conversationId).expect(200)).body.contactAllowed,
  ).toBe(true);
  expect(
    (
      await send('post', '/conversations/' + conversationId + '/messages', {
        body: 'Now reach me at nour@example.test',
      }).expect(201)
    ).body.body,
  ).toContain('nour@example.test');
  const first = await Message.findOne({ conversationId }).sort({ _id: 1 }).lean();
  expect(first.body).not.toContain('nour@example.test');
  await Message.updateOne({ _id: first._id }, { $set: { hiddenAt: instant } });
  expect(
    (
      await send('get', '/conversations/' + conversationId + '/messages?limit=50').expect(200)
    ).body.data.find((m) => m._id === String(first._id)).body,
  ).toBe('This message was hidden by moderation.');
});
it('preferences are self-only, reject security opt-out, and preserve notifications when email or socket delivery fails', async () => {
  await send('get', '/users/me/notification-preferences', {}, 'visitor').expect(401);
  expect((await send('get', '/users/me/notification-preferences').expect(200)).body).toEqual({
    booking: true,
    messages: true,
    reviews: true,
  });
  await send('patch', '/users/me/notification-preferences', {
    booking: false,
    messages: false,
    reviews: false,
    security: false,
  }).expect(400);
  await send(
    'patch',
    '/users/me/notification-preferences',
    { booking: false, messages: false, reviews: false },
    'host',
  ).expect(200);
  await Conversation.updateOne({ _id: conversationId }, { $unset: { lastMessageEmailAt: 1 } });
  const count = await DevEmail.countDocuments();
  await send('post', '/conversations/' + conversationId + '/messages', {
    body: 'Preference respected',
  }).expect(201);
  expect(await DevEmail.countDocuments()).toBe(count);
  expect(
    (await send('get', '/notifications/unread-count', {}, 'host').expect(200)).body.messages,
  ).toBeGreaterThan(0);
  await send(
    'patch',
    '/users/me/notification-preferences',
    { booking: true, messages: true, reviews: true },
    'host',
  ).expect(200);
  vi.spyOn(app.locals.email, 'send').mockRejectedValueOnce(new Error('Mail unavailable'));
  const sent = (
    await send('post', '/conversations/' + conversationId + '/messages', {
      body: 'Durable even without email',
    }).expect(201)
  ).body;
  expect(await Message.exists({ _id: sent._id })).toBeTruthy();
  const notifications = (await send('get', '/notifications?limit=50', {}, 'host').expect(200)).body;
  expect(notifications.data.some((n) => n.body === 'Durable even without email')).toBe(true);
  expect(notifications.data.every((n) => !n.userId)).toBe(true);
  await send('post', '/notifications/read', { all: true }, 'host').expect(200);
  expect(
    (await send('get', '/notifications/unread-count', {}, 'host').expect(200)).body.count,
  ).toBe(0);
  vi.restoreAllMocks();
  vi.spyOn(Notification, 'create').mockRejectedValueOnce(new Error('Write rejected'));
  const before = await Message.countDocuments({ conversationId });
  await send('post', '/conversations/' + conversationId + '/messages', {
    body: 'Must roll back',
  }).expect(500);
  expect(await Message.countDocuments({ conversationId })).toBe(before);
  vi.restoreAllMocks();
});

it('broadcasts ephemeral typing only to joined conversation participants and never stores a message', async () => {
  const [guest, host, other] = await Promise.all(['guest', 'host', 'other'].map(connect));
  try {
    await guest.emitWithAck('conversation:join', conversationId);
    await host.emitWithAck('conversation:join', conversationId);
    const before = await Message.countDocuments({ conversationId });
    expect(
      await other.emitWithAck('conversation:typing', { conversationId, active: true }),
    ).toEqual({ accepted: false });
    const received = once(host, 'conversation:typing');
    expect(
      await guest.emitWithAck('conversation:typing', { conversationId, active: true }),
    ).toEqual({ accepted: true });
    const signal = await received;
    expect(signal).toEqual({ conversationId, userId: fixtureId(1), active: true });
    const stopped = once(host, 'conversation:typing');
    await guest.emitWithAck('conversation:typing', { conversationId, active: false });
    expect((await stopped).active).toBe(false);
    expect(await Message.countDocuments({ conversationId })).toBe(before);
  } finally {
    guest.close();
    host.close();
    other.close();
  }
});
