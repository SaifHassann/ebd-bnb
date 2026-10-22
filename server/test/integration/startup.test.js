import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import { expect, it } from 'vitest';
import mongoose from 'mongoose';
import { startServer } from '../../src/server.js';
import { testEnv } from '../helpers.js';

it('boots a real HTTP listener and closes HTTP/database idempotently', async () => {
  const running = await startServer({ ...testEnv(), PORT: 0 });
  try {
    const response = await fetch(`http://127.0.0.1:${running.server.address().port}/api/health`);
    expect(response.status).toBe(200);
    expect((await response.json()).db).toBe('up');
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

it('masks malformed database credentials in startup failure output', async () => {
  const env = Object.fromEntries(
    Object.entries({ ...process.env, ...testEnv(), MONGODB_URI: 'mongodb://user:do-not-echo@' })
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => [key, String(value)]),
  );
  const run = promisify(execFile)(
    process.execPath,
    [fileURLToPath(new URL('../../src/server.js', import.meta.url))],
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
