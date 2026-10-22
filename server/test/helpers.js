import { parseEnv } from '../src/config/env.js';
export const productionSource = {
  NODE_ENV: 'production',
  APP_URL: 'https://ebd.example',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/test',
  JWT_ACCESS_SECRET: 'a'.repeat(32),
  TWO_FACTOR_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
  LOCATION_PRIVACY_SECRET: Buffer.alloc(32, 2).toString('base64'),
  SMTP_HOST: 'smtp.example',
  SMTP_PORT: '587',
  SMTP_USER: 'test',
  SMTP_PASS: 'test-only-password',
  EMAIL_FROM: 'noreply@ebd.example',
};
export function testEnv(overrides = {}) {
  return parseEnv({ NODE_ENV: 'test', LOG_LEVEL: 'silent', ...overrides }, { warn: () => {} });
}
