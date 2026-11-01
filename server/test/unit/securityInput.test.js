import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { safeInputSchema } from '@ebd/shared';
import { createApp } from '../../src/app.js';
import { createLogger } from '../../src/config/logger.js';
import { testEnv } from '../helpers.js';
import { securityRoutes, routePath } from '../securityCases.js';

const env = testEnv();
const app = createApp({ env, logger: createLogger(env) });
const operators = [{ $gt: '' }, { $ne: null }];
describe('security regression: operator injection', () => {
  for (const route of securityRoutes) {
    const fields = Object.keys(route.query?.shape ?? {});
    if (!fields.length) fields.push('q');
    for (const field of fields) {
      it(`${route.method.toUpperCase()} ${route.path}: ${field} rejects both operators in query and JSON`, async () => {
        for (const operator of operators) {
          const key = Object.keys(operator)[0];
          for (const query of [
            { [field]: JSON.stringify(operator) },
            { [`${field}[${key}]`]: String(operator[key]) },
          ]) {
            const client = request(app);
            const response = await client[route.method](`/api${routePath(route)}`)
              .set('Origin', env.APP_URL)
              .query(query)
              .send({});
            expect(response.status).toBe(400);
            expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
            expect(response.body).not.toHaveProperty('data');
          }
          const client = request(app);
          const response = await client[route.method](`/api${routePath(route)}`)
            .set('Origin', env.APP_URL)
            .send({ [field]: operator });
          expect(response.status).toBe(400);
          expect(response.body).toMatchObject({ code: 'VALIDATION_ERROR' });
          expect(response.body).not.toHaveProperty('data');
        }
      });
    }
  }
  it('login rejects email/password operators and nested operators before account lookup', async () => {
    for (const field of ['email', 'password'])
      for (const operator of operators) {
        for (const value of [operator, JSON.stringify(operator)]) {
          const response = await request(app)
            .post('/api/auth/login')
            .set('Origin', env.APP_URL)
            .send({ email: 'guest@ebdbnb.test', password: 'Nile!Stay602', [field]: value });
          expect(response.status).toBe(400);
          expect(response.headers['set-cookie']).toBeUndefined();
        }
      }
    expect(safeInputSchema.safeParse({ total: { nested: [{ $ne: null }] } }).success).toBe(false);
    expect(safeInputSchema.safeParse({ 'price.$gt': 0 }).success).toBe(false);
  });
  it('keeps ordinary money, braces and script text while bounding deeply nested input', () => {
    for (const value of [
      'Only $50',
      'Welcome {guestFirstName}',
      '<script>alert(1)</script>',
      '{"city":"Berlin"}',
      '["Cairo"]',
    ])
      expect(safeInputSchema.parse({ value })).toEqual({ value });
    let nested = {};
    for (let i = 0; i < 10001; i++) nested = { child: nested };
    expect(safeInputSchema.safeParse(nested).success).toBe(false);
  });
});
