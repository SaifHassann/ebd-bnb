import { execFile, fork } from 'node:child_process';
import { once } from 'node:events';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { readFile, rm, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { startServer } from '../../server.js';
import * as database from '../../db.js';
import { testEnv, productionSource } from '../helpers.js';
import { uploadsDirectory } from '../../providers/storage/local.js';

it('boots a real HTTP listener and closes HTTP/database idempotently', async () => {
  const running = await startServer({ ...testEnv(), PORT: 0 });
  try {
    const response = await fetch(`http://127.0.0.1:${running.server.address().port}/api/health`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
    const diagnostics = await fetch(
      `http://127.0.0.1:${running.server.address().port}/api/diagnostics`,
    );
    expect((await diagnostics.json()).db).toBe('up');
  } finally {
    await running.close();
    await running.close();
  }
  expect(running.server.listening).toBe(false);
  expect(mongoose.connection.readyState).toBe(0);
});
it('cleans up its database if the requested HTTP port is already occupied', async () => {
  const occupied = createServer();
  await new Promise((resolve) => occupied.listen(0, resolve));
  try {
    await expect(
      startServer({ ...testEnv(), PORT: occupied.address().port }),
    ).rejects.toMatchObject({ code: 'EADDRINUSE' });
    expect(mongoose.connection.readyState).toBe(0);
  } finally {
    await new Promise((resolve) => occupied.close(resolve));
  }
});

it('withholds the API during database startup and releases the port if startup fails', async () => {
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  const connecting = Promise.withResolvers();
  const release = Promise.withResolvers();
  const connect = vi.spyOn(database, 'connectDatabase').mockImplementationOnce(async () => {
    connecting.resolve();
    await release.promise;
    throw new Error('Database unavailable');
  });
  const startup = startServer({ ...testEnv(), PORT: port });
  try {
    await Promise.race([connecting.promise, startup]);
    const response = await fetch(`http://127.0.0.1:${port}/api/config`);
    expect(response.status).toBe(503);
    expect(response.headers.get('Retry-After')).toBe('1');
  } finally {
    release.resolve();
    connect.mockRestore();
    await expect(startup).rejects.toThrow('Database unavailable');
  }
  await new Promise((resolve, reject) => probe.once('error', reject).listen(port, resolve));
  await new Promise((resolve) => probe.close(resolve));
});

it('masks malformed database credentials in startup failure output', async () => {
  const env = Object.fromEntries(
    Object.entries({ ...process.env, ...testEnv(), MONGODB_URI: 'mongodb://user:do-not-echo@' })
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, String(value)]),
  );
  const run = promisify(execFile)(
    process.execPath,
    [fileURLToPath(new URL('../../server.js', import.meta.url))],
    { env },
  );
  await expect(run).rejects.toMatchObject({
    code: 1,
    stderr: expect.stringContaining('Startup failed'),
  });
  await run.catch((error) => {
    expect(error.stderr).not.toContain('do-not-echo');
    expect(error.stdout).not.toContain('do-not-echo');
  });
});

it('regenerates missing bundled images in production without reseeding a persistent database', async () => {
  const memory = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  let running;
  try {
    await mongoose.connect(memory.getUri());
    await mongoose.connection.collection('preserved').insertOne({ value: 'keep' });
    await mongoose.disconnect();
    const assets = new URL('../../seed/assets/photos/', import.meta.url);
    const [photo] = JSON.parse(await readFile(new URL('manifest.json', assets), 'utf8'));
    const digest = createHash('sha256')
      .update(await readFile(new URL(photo.file, assets)))
      .digest('hex')
      .slice(0, 24);
    const filename = resolve(uploadsDirectory, `seed-v1-${digest}`, '400.webp');
    await rm(filename, { force: true });
    running = await startServer(
      {
        ...testEnv(productionSource),
        MONGODB_URI: memory.getUri(),
        PORT: 0,
      },
      { emailTransport: { verify: async () => true } },
    );
    await access(filename);
    expect(await mongoose.connection.collection('preserved').findOne()).toMatchObject({
      value: 'keep',
    });
    expect(await mongoose.connection.collection('listings').countDocuments()).toBe(0);
    const response = await fetch(
      `http://127.0.0.1:${running.server.address().port}/uploads/seed-v1-${digest}/400.webp`,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('image/webp');
  } finally {
    await running?.close();
    await mongoose.disconnect();
    await memory.stop();
  }
});

it('refuses production readiness when the email provider fails without connecting a database or leaking secrets', async () => {
  await expect(
    startServer(
      { ...productionSource, LOG_LEVEL: 'silent', PORT: 0 },
      {
        emailTransport: {
          verify: async () => {
            throw new Error('secret-password');
          },
        },
      },
    ),
  ).rejects.toMatchObject({
    code: 'EMAIL_PROVIDER_UNAVAILABLE',
    message: 'SMTP verification failed. Check SMTP credentials, TLS and outbound connectivity.',
  });
  expect(mongoose.connection.readyState).toBe(0);
});

describe('browser-runner shutdown', () => {
  const grouped = process.platform !== 'win32';
  let child;
  let closed;
  let diagnostic = '';
  function stop() {
    if (child && child.exitCode === null && child.signalCode === null) {
      if (grouped) process.kill(-child.pid, 'SIGTERM');
      else child.kill('SIGTERM');
    }
  }
  beforeAll(async () => {
    child = fork(fileURLToPath(new URL('../fixtures/ownedReplica.js', import.meta.url)), [], {
      execArgv: [],
      detached: grouped,
      silent: true,
      env: { ...process.env, PORT: '0' },
    });
    closed = once(child, 'close');
    child.stdout.resume();
    child.stderr.on('data', (chunk) => {
      diagnostic += chunk;
    });
    await Promise.race([
      once(child, 'message').then(([message]) => expect(message.ready).toBe(true)),
      closed.then(() => {
        throw new Error('The replica fixture exited before startup');
      }),
    ]);
  });
  afterAll(async () => {
    stop();
    await closed;
  });
  it('shuts down the owned replica cleanly when a browser runner signals the process group', async () => {
    stop();
    const [code, signal] = await closed;
    expect(code === 0 || (!grouped && signal === 'SIGTERM')).toBe(true);
    expect(diagnostic).not.toMatch(/MongoServerSelectionError|ECONNREFUSED/);
  });
});
