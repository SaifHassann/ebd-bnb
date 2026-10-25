import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import dotenv from 'dotenv';
import { parseEnv, EnvironmentError } from './config/env.js';
import { createLogger } from './config/logger.js';
import { connectDatabase } from './config/database.js';
import { createApp } from './app.js';
import { prepareSeedPhotos } from '../seed/photos.js';
import { startBookingJobs } from './jobs/bookings.js';
import { attachSockets } from './sockets/index.js';

export async function startServer(source = process.env) {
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
    closeDatabase = await connectDatabase(env, logger);
    // Bundled seed photos survive ephemeral deployments without reseeding a persistent database.
    await prepareSeedPhotos();
    // L2.6: a real HTTP server gives Socket.IO an attachment point in Phase 5.
    const app = createApp({ env, logger });
    server = createServer(app);
    io = attachSockets(server, app.locals);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(env.PORT, resolve);
    });
    stopJobs = startBookingJobs(app.locals);
    logger.info({ port: server.address().port, mode: env.NODE_ENV }, "ebd bn'b API ready");
    return { server, close };
  } catch (error) {
    await close();
    throw error;
  }
}

export async function runServer() {
  dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true });
  try {
    const running = await startServer();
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
      error instanceof EnvironmentError
        ? error.message
        : 'Startup failed; check database connectivity and configuration.',
    );
    process.exitCode = 1;
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
  await runServer();
