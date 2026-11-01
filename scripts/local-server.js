import { fork } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const root = fileURLToPath(new URL('../', import.meta.url));
export async function startLocalServer({
  production = false,
  port = 0,
  appUrl,
  identityOnly = false,
} = {}) {
  let memory;
  let child;
  let stopping;
  const stop = () =>
    (stopping ??= (async () => {
      if (child && child.exitCode === null && child.signalCode === null) {
        const exited = once(child, 'exit');
        child.kill('SIGTERM');
        const timeout = setTimeout(() => child.kill('SIGKILL'), 12000).unref();
        try {
          await exited;
        } finally {
          clearTimeout(timeout);
        }
      }
      await memory?.stop();
    })());
  try {
    const env = {
      ...process.env,
      NODE_ENV: production ? 'production' : 'test',
      PORT: String(port),
      APP_URL: appUrl ?? `http://127.0.0.1:${port || 3000}`,
      MONGODB_URI: '',
      LOG_LEVEL: 'warn',
      STRIPE_SECRET_KEY: '',
      STRIPE_PUBLISHABLE_KEY: '',
      STRIPE_WEBHOOK_SECRET: '',
      CLOUDINARY_URL: '',
      SMTP_HOST: '',
      SMTP_USER: '',
      SMTP_PASS: '',
      EMAIL_FROM: '',
      GOOGLE_CLIENT_ID: '',
      GEOCODER_USER_AGENT: '',
    };
    for (const key of ['JWT_ACCESS_SECRET', 'TWO_FACTOR_ENCRYPTION_KEY', 'LOCATION_PRIVACY_SECRET'])
      env[key] = randomBytes(32).toString('base64');
    if (production || identityOnly) {
      memory = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
      env.MONGODB_URI = memory.getUri();
      // Seed only this launcher's disposable database; normal production never auto-seeds.
      const { default: mongoose } = await import('mongoose');
      const { seedDatabase } = await import('../server/src/services/seedService.js');
      await mongoose.connect(env.MONGODB_URI, { autoIndex: false, autoCreate: false });
      try {
        await seedDatabase({ privacySecret: env.LOCATION_PRIVACY_SECRET, identityOnly });
      } finally {
        await mongoose.disconnect();
      }
      // Local-only test configuration; delivery is tested with an injected SMTP transport.
      if (production)
        Object.assign(env, {
          SMTP_HOST: '127.0.0.1',
          SMTP_PORT: '9',
          SMTP_USER: 'local-test',
          SMTP_PASS: 'local-test',
          EMAIL_FROM: 'test@ebdbnb.test',
        });
    }
    child = fork(fileURLToPath(new URL('../server/src/server.js', import.meta.url)), [], {
      cwd: root,
      env,
      silent: true,
    });
    child.stdout.pipe(process.stdout);
    child.stderr.pipe(process.stderr);
    const url = await new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Local server did not become ready within 120 seconds')),
        120000,
      );
      child.once('error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
      child.once('exit', (code) => {
        clearTimeout(timer);
        reject(new Error(`Local server exited before readiness (${code})`));
      });
      child.once('message', (message) => {
        if (message.type === 'ready') {
          clearTimeout(timer);
          resolve(`http://127.0.0.1:${message.port}`);
        }
      });
    });
    return { url, stop, child };
  } catch (error) {
    await stop();
    throw error;
  }
}
export function stopOnSignals(server) {
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () =>
      server.stop().then(
        () => process.exit(0),
        () => process.exit(1),
      ),
    );
}
