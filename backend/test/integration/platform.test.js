import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { Writable } from 'node:stream';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import express from 'express';
import { z } from 'zod';
import { createApp } from '../../app.js';
import { createLogger } from '../../config/logger.js';
import { connectDatabase } from '../../db.js';
import { validate } from '../../middleware/validate.js';
import { errorHandler } from '../../middleware/errorHandler.js';
import { AppError } from '../../utils/AppError.js';
import { getHealth } from '../../services/platformService.js';
import { parseEnv } from '../../config/env.js';
import { testEnv, productionSource } from '../helpers.js';

let closeDatabase;
let directory;
const env = testEnv();
const logger = createLogger(env);
const app = createApp({ env, logger });
beforeAll(async () => {
  closeDatabase = await connectDatabase(env, logger);
  directory = await mkdtemp(join(tmpdir(), 'ebd-static-'));
  await writeFile(join(directory, 'index.html'), '<!doctype html><title>ebd test shell</title>');
});
afterAll(async () => {
  await closeDatabase?.();
  await rm(directory, { recursive: true, force: true });
});

describe('platform and HTTP boundaries', () => {
  it('reports a real connected database, uptime and version', async () => {
    const response = await request(app).get('/api/health').expect(200);
    expect(response.body).toEqual({ status: 'ok' });
    const diagnostics = await request(app).get('/api/diagnostics').expect(200);
    expect(diagnostics.body).toMatchObject({ status: 'ok', db: 'up', version: '1.0.0' });
    expect(diagnostics.body.uptime).toBeGreaterThanOrEqual(0);
    expect(response.headers['x-request-id']).toMatch(/^[a-f\d-]{36}$/);
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['cache-control']).toBe('no-store');
  });
  it('returns only safe public configuration', async () => {
    const response = await request(app).get('/api/config').expect(200);
    expect(response.body).toEqual({
      currency: 'USD',
      approvalRequired: false,
      announcement: { enabled: false, text: '' },
      fees: { guestBps: 1200, hostBps: 300, taxBps: 0 },
      features: {
        stripe: false,
        cloudinary: false,
        smtp: false,
        brevo: false,
        resend: false,
        google: false,
        uploads: true,
        geocoding: false,
      },
      stripePublishableKey: null,
      googleClientId: null,
    });
    expect(JSON.stringify(response.body)).not.toContain(env.JWT_SECRET);
  });
  it('rejects unknown query fields without mutating Express 5 query', async () => {
    await request(app)
      .get('/api/config?roles=admin')
      .expect(400)
      .expect((response) => {
        expect(response.body.code).toBe('VALIDATION_ERROR');
        expect(response.body.details).toHaveLength(1);
      });
  });
  it.each([undefined, 'https://other.example', 'null'])(
    'rejects mutation Origin %s',
    async (origin) => {
      const req = request(app).post('/api/auth/refresh').set('Cookie', 'ebd_rt=expired');
      if (origin) req.set('Origin', origin);
      const response = await req.send({}).expect(403);
      expect(response.body.code).toBe('BAD_ORIGIN');
    },
  );
  it('accepts the configured origin or referer and rejects deceptive origin precedence', async () => {
    await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', 'ebd_rt=expired')
      .set('Origin', env.APP_URL)
      .send({})
      .expect(401);
    await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', 'ebd_rt=expired')
      .set('Referer', env.APP_URL + '/form')
      .send({})
      .expect(401);
    await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', 'ebd_rt=expired')
      .set('Origin', 'https://evil.example')
      .set('Referer', env.APP_URL)
      .send({})
      .expect(403);
  });
  it('normalizes malformed JSON and oversized bodies', async () => {
    const bad = await request(app)
      .post('/api/missing')
      .set('Origin', env.APP_URL)
      .set('Content-Type', 'application/json')
      .send('{')
      .expect(400);
    expect(bad.body.code).toBe('INVALID_JSON');
    const large = await request(app)
      .post('/api/missing')
      .set('Origin', env.APP_URL)
      .send({ value: 'x'.repeat(70000) })
      .expect(400);
    expect(large.body.code).toBe('BODY_TOO_LARGE');
  });
  it('returns JSON 404 for unknown endpoints', async () => {
    const response = await request(app).get('/api/unknown').expect(404);
    expect(response.body).toEqual({ error: 'Resource not found', code: 'NOT_FOUND' });
  });
  it('serves production SPA routes while preserving API and missing-asset 404s', async () => {
    const production = createApp({
      env: parseEnv(productionSource),
      logger,
      clientDirectory: directory,
    });
    await request(production)
      .get('/')
      .expect(200)
      .expect(/ebd test shell/);
    await request(production)
      .get('/nope')
      .expect(200)
      .expect(/ebd test shell/);
    await request(production)
      .get('/photo-credits')
      .set('Accept', 'text/html')
      .expect(200)
      .expect(/ebd test shell/);
    await request(production)
      .get('/photo-credits')
      .set('Accept', 'text/plain')
      .expect(200)
      .expect('Content-Type', /text\/plain/)
      .expect(/Property photography credits/);
    const [seedPhoto] = JSON.parse(
      await readFile(new URL('../../seed/assets/photos/manifest.json', import.meta.url), 'utf8'),
    );
    await request(production)
      .get(`/seed-assets/${seedPhoto.file}`)
      .expect(200)
      .expect('Content-Type', /image\/webp/);
    await request(production).get('/api/nope').expect(404).expect('Content-Type', /json/);
    await request(production).get('/missing.js').expect(404);
    await request(production).get('/api/dev/mail').expect(404);
    const config = await request(production).get('/api/config').expect(200);
    expect(config.body.features.uploads).toBe(false);
  });
  it('sets restrictive security headers and does not leak request secrets into logs', async () => {
    let output = '';
    const sink = new Writable({
      write(chunk, _encoding, callback) {
        output += chunk.toString();
        callback();
      },
    });
    const logged = createApp({ env, logger: createLogger({ LOG_LEVEL: 'info' }, sink) });
    const response = await request(logged)
      .post('/api/missing?token=private-query')
      .set('Origin', env.APP_URL)
      .set('Cookie', 'ebd_at=private-cookie')
      .set('Authorization', 'Bearer private-header')
      .send({ password: 'private-password', cardNumber: 'private-card' })
      .expect(404);
    expect(response.headers['content-security-policy']).toContain("object-src 'none'");
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    for (const secret of [
      'private-query',
      'private-cookie',
      'private-header',
      'private-password',
      'private-card',
    ])
      expect(output).not.toContain(secret);
    expect(output).toContain('statusCode');
  });
});

describe('middleware contracts', () => {
  it('stores validated input separately and formats application errors', async () => {
    const fixture = express();
    fixture.use(express.json());
    fixture.post('/validate', validate(z.strictObject({ name: z.string().min(1) })), (req, res) =>
      res.json(req.validated.body),
    );
    fixture.get('/limited', () => {
      const error = new AppError(429, 'ACCOUNT_LOCKED', 'Try again later');
      error.retryAfter = 60;
      throw error;
    });
    fixture.get('/fail', async () => {
      throw new Error('private-provider-secret');
    });
    fixture.use(errorHandler);
    await request(fixture).post('/validate').send({ name: 'Saif' }).expect(200, { name: 'Saif' });
    await request(fixture).post('/validate').send({ name: '' }).expect(400);
    const limited = await request(fixture).get('/limited').expect(429);
    expect(limited.headers['retry-after']).toBe('60');
    const failed = await request(fixture).get('/fail').expect(500);
    expect(failed.body).toEqual({ error: 'Something went wrong', code: 'INTERNAL_ERROR' });
  });
  it('reports degraded readiness after disconnect', async () => {
    await closeDatabase();
    closeDatabase = undefined;
    expect(getHealth().db).toBe('down');
    await request(app).get('/api/diagnostics').expect(503);
    await request(app).get('/api/health').expect(200, { status: 'ok' });
  });
});
