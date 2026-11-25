import { Server } from 'socket.io';
import { authenticate } from '../services/sessionService.js';
import { accessCredential } from '../utils/authCookies.js';
import { now } from '../utils/clock.js';
import { objectIdSchema } from '@ebd/shared';
import { participantConversation } from '../services/conversationService.js';
export function attachSockets(server, context) {
  const io = new Server(server, {
    allowRequest: (req, callback) =>
      callback(
        null,
        req.headers.authorization !== undefined || req.headers.origin === context.env.APP_URL,
      ),
  });
  context.io = io;
  const token = (socket) =>
    accessCredential(
      socket.handshake.headers.authorization,
      (socket.handshake.headers.cookie ?? '')
        .split(';')
        .map((v) => v.trim())
        .find((v) => v.startsWith('ebd_at='))
        ?.slice(7),
    );
  io.use(async (socket, next) => {
    try {
      socket.data.auth = await authenticate(token(socket), context.env);
      next();
    } catch {
      next(new Error('Please sign in'));
    }
  });
  io.on('connection', (socket) => {
    const { user, familyId } = socket.data.auth;
    socket.join(`user:${user._id}`);
    socket.join(`session:${familyId}`);
    socket.use(async (_packet, next) => {
      try {
        socket.data.auth = await authenticate(token(socket), context.env);
        next();
      } catch {
        socket.disconnect(true);
      }
    });
    socket.on('session:check', (ack) => {
      if (typeof ack === 'function') ack({ authenticated: true });
    });
    socket.on('conversation:join', async (id, ack) => {
      if (typeof ack !== 'function') return;
      if (!objectIdSchema.safeParse(id).success)
        return ack({ error: 'Invalid conversation', code: 'INVALID_ID', status: 400 });
      try {
        await participantConversation(id, socket.data.auth.user);
        await socket.join('conversation:' + id);
        ack({ joined: true });
      } catch (error) {
        ack({
          error: 'Conversation unavailable',
          code: error.code ?? 'FORBIDDEN',
          status: error.status ?? 403,
        });
      }
    });
    let lastTypingAt = -Infinity;
    socket.on('conversation:typing', (input, ack) => {
      const id = input?.conversationId;
      const room = 'conversation:' + id;
      const permitted =
        objectIdSchema.safeParse(id).success &&
        typeof input?.active === 'boolean' &&
        Boolean(socket.data.auth.user.emailVerifiedAt) &&
        socket.rooms.has(room);
      if (permitted && (!input.active || now().getTime() - lastTypingAt >= 750)) {
        if (input.active) lastTypingAt = now().getTime();
        socket.to(room).volatile.emit('conversation:typing', {
          conversationId: id,
          userId: String(user._id),
          active: input.active,
        });
      }
      if (typeof ack === 'function') ack({ accepted: permitted });
    });
    socket.on('conversation:leave', (id) => {
      if (objectIdSchema.safeParse(id).success) socket.leave('conversation:' + id);
    });
    // Force a fresh handshake at access-token expiry; the HTTP client coordinates cookie refresh.
    const timer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, socket.data.auth.accessExpiresAt - now()),
    ).unref();
    socket.on('disconnect', () => clearTimeout(timer));
  });
  return io;
}
