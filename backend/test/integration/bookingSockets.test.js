import { beforeAll, afterAll, it, expect } from 'vitest';
import { createServer } from 'node:http';
import { io as client } from 'socket.io-client';
import request from 'supertest';
import { createApp } from '../../app.js';
import { attachSockets } from '../../sockets/index.js';
import { connectDatabase } from '../../db.js';
import { createLogger } from '../../config/logger.js';
import { createSession } from '../../services/sessionService.js';
import { deliverBookingEvent } from '../../services/bookingEventService.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
const env = testEnv(),
  logger = createLogger(env),
  app = createApp({ env, logger });
let close, server, io, url;
beforeAll(async () => {
  close = await connectDatabase(env, logger);
  server = createServer(app);
  io = attachSockets(server, app.locals);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  url = `http://127.0.0.1:${server.address().port}`;
});
afterAll(async () => {
  await new Promise((r) => io.close(r));
  await close();
});
const connect = (cookie = '', origin = env.APP_URL) =>
  client(url, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { Origin: origin, Cookie: cookie },
  });
const once = (socket, event) => new Promise((resolve) => socket.once(event, resolve));
it('accepts an explicit Bearer handshake without a browser origin and disconnects on HTTP revocation', async () => {
  const { accessToken } = await createSession(fixtureId(1), {}, env);
  const authorization = 'Bearer ' + accessToken;
  const socket = client(url, {
    transports: ['websocket'],
    reconnection: false,
    extraHeaders: { Authorization: authorization },
  });
  try {
    await once(socket, 'connect');
    const disconnected = once(socket, 'disconnect');
    await request(app).post('/api/auth/logout').set('Authorization', authorization).expect(204);
    await disconnected;
  } finally {
    socket.close();
  }
});
it('rejects missing cookies and foreign origins', async () => {
  for (const origin of [env.APP_URL, 'https://foreign.example']) {
    const socket = connect('', origin);
    try {
      expect(await once(socket, 'connect_error')).toBeInstanceOf(Error);
    } finally {
      socket.close();
    }
  }
});
it('booking updates reach only participants, contain no private terms, and logout immediately disconnects', async () => {
  const uid = fixtureId(1),
    hid = fixtureId(2),
    other = fixtureId(4);
  const cookies = await Promise.all(
    [uid, hid, other].map(async (id) => `ebd_at=${(await createSession(id, {}, env)).accessToken}`),
  );
  const sockets = cookies.map((c) => connect(c));
  try {
    await Promise.all(sockets.map((s) => once(s, 'connect')));
    const foreign = [];
    sockets[2].on('booking:updated', (e) => foreign.push(e));
    const events = sockets.slice(0, 2).map((s) => once(s, 'booking:updated'));
    await deliverBookingEvent(
      {
        bookingId: fixtureId(999),
        status: 'confirmed',
        notifications: [uid, hid].map((userId) => ({
          userId,
          title: 'Booking confirmed',
          body: 'Confirmed',
          link: '/trips/example',
        })),
      },
      { io },
    );
    for (const event of await Promise.all(events))
      expect(event).toEqual({ bookingId: fixtureId(999), status: 'confirmed' });
    expect(foreign).toEqual([]);
    const disconnected = once(sockets[0], 'disconnect');
    await request(app)
      .post('/api/auth/logout')
      .set('Origin', env.APP_URL)
      .set('Cookie', cookies[0])
      .send({})
      .expect(204);
    expect(await disconnected).toBe('io server disconnect');
    const rejected = connect(cookies[0]);
    try {
      expect(await once(rejected, 'connect_error')).toBeInstanceOf(Error);
    } finally {
      rejected.close();
    }
  } finally {
    sockets.forEach((s) => s.close());
  }
});
it('admin forced device revocation disconnects the selected family immediately', async () => {
  const userId = fixtureId(1),
    adminId = fixtureId(3);
  const userCookie = `ebd_at=${(await createSession(userId, {}, env)).accessToken}`;
  const adminCookie = `ebd_at=${(await createSession(adminId, {}, env)).accessToken}`;
  const socket = connect(userCookie);
  try {
    await once(socket, 'connect');
    const disconnected = once(socket, 'disconnect');
    await request(app)
      .delete(`/api/admin/users/${userId}/sessions`)
      .set('Origin', env.APP_URL)
      .set('Cookie', adminCookie)
      .send({ reason: 'Socket verification' })
      .expect(204);
    expect(await disconnected).toBe('io server disconnect');
  } finally {
    socket.close();
  }
});
