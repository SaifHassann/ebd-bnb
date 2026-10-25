import { Server } from 'socket.io';
import { authenticate } from '../services/sessionService.js';
import { now } from '../utils/clock.js';
export function attachSockets(server, context) {
  const io = new Server(server, {
    allowRequest: (req, callback) => callback(null, req.headers.origin === context.env.APP_URL),
  });
  context.io = io;
  const token = (socket) =>
    (socket.handshake.headers.cookie ?? '')
      .split(';')
      .map((v) => v.trim())
      .find((v) => v.startsWith('ebd_at='))
      ?.slice(7);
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
    // Force a fresh handshake at access-token expiry; the HTTP client coordinates cookie refresh.
    const timer = setTimeout(
      () => socket.disconnect(true),
      Math.max(0, socket.data.auth.accessExpiresAt - now()),
    ).unref();
    socket.on('disconnect', () => clearTimeout(timer));
  });
  return io;
}
