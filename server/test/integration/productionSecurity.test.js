import { beforeAll, afterAll, it, expect } from 'vitest';
import request from 'supertest';
import { startLocalServer } from '../../../scripts/local-server.js';
import { createApp } from '../../src/app.js';
import { createLogger } from '../../src/config/logger.js';
import { parseEnv } from '../../src/config/env.js';
import { productionSource } from '../helpers.js';
let server;
beforeAll(async () => {
  server = await startLocalServer({ production: true });
});
afterAll(async () => {
  await server?.stop();
});

it('security regression: real production-local responses carry CSP/helmet and secure session cookies', async () => {
  for (const path of ['/api/health', '/api/config', '/api/listings', '/api/not-a-route']) {
    const response = await fetch(server.url + path);
    expect(response.status).toBe(path.endsWith('not-a-route') ? 404 : 200);
    const csp = response.headers.get('content-security-policy');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/script-src[^;]*'unsafe-(?:inline|eval)'/);
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('SAMEORIGIN');
    expect(response.headers.get('strict-transport-security')).toContain('max-age=');
    expect(response.headers.get('referrer-policy')).toBe('no-referrer');
    expect(response.headers.get('x-powered-by')).toBeNull();
  }
  const response = await fetch(server.url + '/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'http://127.0.0.1:3000', 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'guest@ebdbnb.test', password: 'Nile!Stay602' }),
  });
  expect(response.status).toBe(200);
  const cookies = response.headers.getSetCookie();
  expect(cookies).toHaveLength(2);
  for (const cookie of cookies) {
    expect(cookie).toMatch(/; HttpOnly(?:;|$)/);
    expect(cookie).toMatch(/; Secure(?:;|$)/);
    expect(cookie).toMatch(/; SameSite=Lax(?:;|$)/);
  }
  expect((await fetch(server.url + '/api/dev/mail')).status).toBe(404);
});

it('security regression: production malformed JSON, missing paths and unexpected errors never expose stacks', async () => {
  const malformed = await fetch(server.url + '/api/auth/login', {
    method: 'POST',
    headers: { Origin: 'http://127.0.0.1:3000', 'Content-Type': 'application/json' },
    body: '{invalid',
  });
  expect(malformed.status).toBe(400);
  expect(await malformed.json()).toEqual({
    error: 'Request body must be valid JSON',
    code: 'INVALID_JSON',
  });
  const env = parseEnv({ ...productionSource, LOG_LEVEL: 'silent' });
  // A missing deployment asset forces the real final error middleware, without a test-only API.
  const app = createApp({
    env,
    logger: createLogger(env),
    clientDirectory: '/does-not-exist-ebd-security',
  });
  const response = await request(app).get('/');
  expect(response.status).toBe(500);
  expect(response.body).toEqual({ error: 'Something went wrong', code: 'INTERNAL_ERROR' });
  expect(response.text).not.toMatch(/Error:|ENOENT|stack|server\/src|does-not-exist/);
});
