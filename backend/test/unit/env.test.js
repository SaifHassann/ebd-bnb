import { describe, it, expect, vi } from 'vitest';
import { parseEnv } from '../../config/env.js';
import { productionSource } from '../helpers.js';

describe('environment validation', () => {
  it('uses the course JWT secret directly and derives two stable, distinct development keys', () => {
    const source = { MONGODB_URI: 'mongodb://localhost/course', JWT_SECRET: 'grader-key' };
    const warn = vi.fn();
    const first = parseEnv(source, { warn });
    expect(first.JWT_SECRET).toBe(source.JWT_SECRET);
    expect(parseEnv(source, { warn })).toEqual(first);
    expect(first.TWO_FACTOR_ENCRYPTION_KEY).not.toBe(first.LOCATION_PRIVACY_SECRET);
    expect(Buffer.from(first.TWO_FACTOR_ENCRYPTION_KEY, 'base64')).toHaveLength(32);
    expect(warn.mock.calls.flat().join(' ')).not.toContain(source.JWT_SECRET);
    expect(() => parseEnv({ ...productionSource, JWT_SECRET: source.JWT_SECRET })).toThrow(
      'JWT_SECRET',
    );
  });
  it('generates independent ephemeral secrets and warnings in development', () => {
    const warn = vi.fn();
    const env = parseEnv({}, { warn });
    expect(env.PORT).toBe(3000);
    expect(env.APP_URL).toBe('http://localhost:5173');
    expect(warn).toHaveBeenCalledTimes(3);
    expect(
      new Set([env.JWT_SECRET, env.TWO_FACTOR_ENCRYPTION_KEY, env.LOCATION_PRIVACY_SECRET]).size,
    ).toBe(3);
    expect(JSON.stringify(warn.mock.calls)).not.toContain(env.JWT_SECRET);
    expect(JSON.stringify(warn.mock.calls)).toContain(
      "Stored 2FA secrets won't decrypt after a restart",
    );
    expect(JSON.stringify(warn.mock.calls)).not.toContain(env.TWO_FACTOR_ENCRYPTION_KEY);
  });
  it('accepts complete production config and strips non-public environment variables', () => {
    const env = parseEnv({ ...productionSource, UNRELATED_SECRET: 'hidden' });
    expect(env.NODE_ENV).toBe('production');
    expect(env.UNRELATED_SECRET).toBeUndefined();
    expect(Object.isFrozen(env)).toBe(true);
  });
  it('uses Render’s assigned public origin when APP_URL is not set explicitly', () => {
    const env = parseEnv({
      ...productionSource,
      APP_URL: undefined,
      RENDER_EXTERNAL_URL: 'https://ebd-bnb.onrender.com',
    });
    expect(env.APP_URL).toBe('https://ebd-bnb.onrender.com');
  });
  it.each([
    'MONGODB_URI',
    'JWT_SECRET',
    'TWO_FACTOR_ENCRYPTION_KEY',
    'LOCATION_PRIVACY_SECRET',
    'APP_URL',
    'SMTP_HOST',
    'SMTP_USER',
    'SMTP_PASS',
    'EMAIL_FROM',
  ])('requires %s in production', (field) => {
    expect(() => parseEnv({ ...productionSource, [field]: undefined })).toThrow(field);
  });
  it.each([
    { PORT: 'abc' },
    { PORT: '-1' },
    { CURRENCY: 'usd' },
    { TAX_BPS: '10001' },
    { APP_URL: 'https://user:pass@example.com' },
    { APP_URL: 'https://example.com/subpath' },
    { NODE_ENV: 'other' },
    { MONGODB_URI: 'https://database' },
    { TWO_FACTOR_ENCRYPTION_KEY: 'short' },
    { GOOGLE_CLIENT_ID: 'wrong-client-format' },
    { GEOCODER_USER_AGENT: 'no-contact' },
  ])('rejects invalid fields %j without echoing values', (override) => {
    expect(() => parseEnv({ ...productionSource, ...override })).toThrow(/environment fields/);
  });
  it('rejects partial/live Stripe configuration and accepts a complete test trio', () => {
    expect(() => parseEnv({ ...productionSource, STRIPE_SECRET_KEY: 'sk_test_secret' })).toThrow(
      'STRIPE_PUBLISHABLE_KEY',
    );
    expect(() =>
      parseEnv({ ...productionSource, STRIPE_SECRET_KEY: 'sk_live_do-not-print' }),
    ).toThrow('STRIPE_SECRET_KEY');
    const env = parseEnv({
      ...productionSource,
      STRIPE_SECRET_KEY: 'sk_test_secret',
      STRIPE_PUBLISHABLE_KEY: 'pk_test_public',
      STRIPE_WEBHOOK_SECRET: 'whsec_secret',
    });
    expect(env.STRIPE_PUBLISHABLE_KEY).toBe('pk_test_public');
  });
  it('never includes secret values in validation errors', () => {
    try {
      parseEnv({ ...productionSource, TWO_FACTOR_ENCRYPTION_KEY: 'never-echo-this-secret' });
    } catch (error) {
      expect(error.message).not.toContain('never-echo-this-secret');
      expect(error.message).toContain('TWO_FACTOR_ENCRYPTION_KEY');
    }
  });
});
