import { createServer } from 'node:http';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import dotenv from 'dotenv';
import { parseEnv, EnvironmentError } from './config/env.js';
import { createLogger } from './config/logger.js';
import { connectDatabase } from './db.js';
import { createApp } from './app.js';
import { prepareSeedPhotos } from './seed/photos.js';
import { startBookingJobs } from './jobs/bookings.js';
import { attachSockets } from './sockets/index.js';
import { EmailProviderError } from './providers/email/brevo.js';

export async function startServer(source = process.env, emailOptions = {}) {
  const env = parseEnv(source);
  const logger = createLogger(env);
  let closeDatabase;
  let server;
  let shuttingDown;
  let stopJobs;
  let io;
  const close = () =>
    (shuttingDown ??= (async () => {
      await stopJobs?.();
      if (io) await new Promise((resolve) => io.close(resolve));
      if (server?.listening)
        await new Promise((resolve) => {
          server.close(resolve);
          server.closeIdleConnections();
        });
      await closeDatabase?.();
    })());
  try {
    const app = createApp({ env, logger, ...emailOptions });
    if (env.NODE_ENV === 'development') {
      const fallbacks = [
        !env.STRIPE_SECRET_KEY && 'simulated test payments',
        !env.CLOUDINARY_URL && 'local photo storage',
        !env.RESEND_API_KEY && !env.BREVO_API_KEY && !env.SMTP_HOST && 'local development mailbox',
        !env.GEOCODER_USER_AGENT && 'manual map pin placement',
        !env.GOOGLE_CLIENT_ID && 'password sign-in only',
      ].filter(Boolean);
      if (fallbacks.length) logger.warn('Provider fallbacks: ' + fallbacks.join(', '));
    }
    if (env.NODE_ENV === 'production') {
      try {
        await app.locals.email.verify();
      } catch {
        throw new EmailProviderError(
          env.RESEND_API_KEY
            ? 'Resend verification failed. Check RESEND_API_KEY and EMAIL_FROM; use a verified sender domain or the restricted onboarding sender with RESEND_TEST_RECIPIENT.'
            : env.BREVO_API_KEY
              ? 'Brevo verification failed. Check BREVO_API_KEY, EMAIL_FROM, sender verification and transactional email activation.'
              : 'SMTP verification failed. Check SMTP credentials, TLS and outbound connectivity.',
        );
      }
    }
    // Reserve the actual port before seeding. Probes can retry while dependencies start.
    const starting = (_req, res) => {
      res.writeHead(503, { 'Retry-After': '1', Connection: 'close' });
      res.end();
    };
    server = createServer(starting);
    server.listen(env.PORT);
    await once(server, 'listening');
    closeDatabase = await connectDatabase(env, logger);
    // Bundled seed photos survive ephemeral deployments without reseeding a persistent database.
    if (env.MONGODB_URI) await prepareSeedPhotos();
    // L2.6: a real HTTP server gives Socket.IO an attachment point in Phase 5.
    server.off('request', starting);
    server.on('request', app);
    io = attachSockets(server, app.locals);
    stopJobs = startBookingJobs(app.locals);
    logger.info({ port: server.address().port, mode: env.NODE_ENV }, "ebd bn'b API ready");
    return { server, close };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function runServer(emailOptions = {}, { course = false } = {}) {
  dotenv.config({ path: fileURLToPath(new URL('./.env', import.meta.url)), quiet: true });
  try {
    const source = course ? { ...process.env, NODE_ENV: 'development' } : process.env;
    const running = await startServer(source, emailOptions);
    process.send?.({ type: 'ready', port: running.server.address().port });
    for (const signal of ['SIGINT', 'SIGTERM'])
      process.once(signal, () => {
        const deadline = setTimeout(() => process.exit(1), 10000).unref();
        running
          .close()
          .then(() => {
            clearTimeout(deadline);
            process.exit(0);
          })
          .catch(() => process.exit(1));
      });
  } catch (error) {
    // Validation messages contain field names only; database errors can contain credentials.
    console.error(
      error instanceof EnvironmentError || error instanceof EmailProviderError
        ? error.message
        : 'Startup failed; check database connectivity and configuration.',
    );
    process.exitCode = 1;
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
  await runServer({}, { course: process.argv.includes('--course') });
