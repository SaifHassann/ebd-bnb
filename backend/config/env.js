import { createHmac, randomBytes } from 'node:crypto';
import { z } from 'zod';

export class EnvironmentError extends Error {
  constructor(message) {
    super(message);
    this.name = 'EnvironmentError';
  }
}

const optionalText = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().optional(),
);
const secretNames = ['JWT_SECRET', 'TWO_FACTOR_ENCRYPTION_KEY', 'LOCATION_PRIVACY_SECRET'];
const integer = (fallback, min, max) => z.coerce.number().int().min(min).max(max).default(fallback);
const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: integer(3000, 0, 65535),
  APP_URL: z.url().default('http://localhost:5173'),
  MONGODB_URI: optionalText,
  JWT_SECRET: optionalText,
  TWO_FACTOR_ENCRYPTION_KEY: optionalText,
  LOCATION_PRIVACY_SECRET: optionalText,
  CURRENCY: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .default('USD'),
  SERVICE_FEE_GUEST_BPS: integer(1200, 0, 10000),
  SERVICE_FEE_HOST_BPS: integer(300, 0, 10000),
  TAX_BPS: integer(0, 0, 10000),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
  STRIPE_SECRET_KEY: optionalText,
  STRIPE_PUBLISHABLE_KEY: optionalText,
  STRIPE_WEBHOOK_SECRET: optionalText,
  CLOUDINARY_URL: optionalText,
  BREVO_API_KEY: optionalText,
  RESEND_API_KEY: optionalText,
  RESEND_TEST_RECIPIENT: optionalText,
  SEED_ADMIN_PASSWORD: optionalText,
  SMTP_HOST: optionalText,
  SMTP_PORT: integer(587, 1, 65535),
  SMTP_USER: optionalText,
  SMTP_PASS: optionalText,
  EMAIL_FROM: optionalText,
  GOOGLE_CLIENT_ID: optionalText,
  GEOCODER_USER_AGENT: optionalText,
  GEOCODER_URL: z.url().default('https://nominatim.openstreetmap.org/search'),
});

export function parseEnv(source, { warn = console.warn } = {}) {
  const parsedSource = {
    ...source,
    ...(!source.APP_URL && source.NODE_ENV === 'production' && source.RENDER_EXTERNAL_URL
      ? { APP_URL: source.RENDER_EXTERNAL_URL }
      : {}),
  };
  const parsed = schema.safeParse(parsedSource);
  if (!parsed.success) {
    throw new EnvironmentError(
      `Invalid environment fields: ${[...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))].join(', ')}`,
    );
  }
  const env = parsed.data;
  const problems = new Set();
  const appUrl = new URL(env.APP_URL);
  if (
    !['http:', 'https:'].includes(appUrl.protocol) ||
    appUrl.username ||
    appUrl.password ||
    appUrl.pathname !== '/' ||
    appUrl.search ||
    appUrl.hash
  )
    problems.add('APP_URL');
  env.APP_URL = appUrl.origin;
  if (env.MONGODB_URI && !/^mongodb(?:\+srv)?:\/\//.test(env.MONGODB_URI))
    problems.add('MONGODB_URI');
  for (const field of secretNames) {
    if (!env[field]) {
      if (env.NODE_ENV === 'production') problems.add(field);
      else if (source.JWT_SECRET && field !== 'JWT_SECRET') {
        env[field] = createHmac('sha256', env.JWT_SECRET)
          .update('ebd-bnb/course/' + field)
          .digest('base64');
        warn(
          `Using a development key derived from JWT_SECRET for ${field}. Keep JWT_SECRET stable.`,
        );
      } else {
        env[field] = randomBytes(32).toString('base64');
        warn(
          field === 'TWO_FACTOR_ENCRYPTION_KEY'
            ? "WARNING — DEVELOPMENT ONLY: TWO_FACTOR_ENCRYPTION_KEY generated ephemerally. Stored 2FA secrets won't decrypt after a restart. Set a stable key in .env."
            : `DEVELOPMENT ONLY: ${field} generated ephemerally; restarting invalidates dependent data.`,
        );
      }
    } else if (
      field === 'JWT_SECRET'
        ? env.NODE_ENV === 'production' && Buffer.byteLength(env[field]) < 32
        : !/^[A-Za-z0-9+/]{43}=$/.test(env[field]) ||
          Buffer.from(env[field], 'base64').length !== 32 ||
          Buffer.from(env[field], 'base64').toString('base64') !== env[field]
    )
      problems.add(field);
  }
  const stripe = ['STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'STRIPE_WEBHOOK_SECRET'];
  if (stripe.some((key) => env[key])) {
    for (const key of stripe) if (!env[key]) problems.add(key);
    if (env.STRIPE_SECRET_KEY && !env.STRIPE_SECRET_KEY.startsWith('sk_test_'))
      problems.add('STRIPE_SECRET_KEY');
    if (env.STRIPE_PUBLISHABLE_KEY && !env.STRIPE_PUBLISHABLE_KEY.startsWith('pk_test_'))
      problems.add('STRIPE_PUBLISHABLE_KEY');
    if (env.STRIPE_WEBHOOK_SECRET && !env.STRIPE_WEBHOOK_SECRET.startsWith('whsec_'))
      problems.add('STRIPE_WEBHOOK_SECRET');
  }
  if (
    env.GOOGLE_CLIENT_ID &&
    !/^\d+-[a-z0-9-]+\.apps\.googleusercontent\.com$/i.test(env.GOOGLE_CLIENT_ID)
  )
    problems.add('GOOGLE_CLIENT_ID');
  if (env.CLOUDINARY_URL && !env.CLOUDINARY_URL.startsWith('cloudinary://'))
    problems.add('CLOUDINARY_URL');
  const resendTestSender = env.EMAIL_FROM?.toLowerCase() === 'onboarding@resend.dev';
  if (env.RESEND_TEST_RECIPIENT && !z.email().safeParse(env.RESEND_TEST_RECIPIENT).success)
    problems.add('RESEND_TEST_RECIPIENT');
  if (env.BREVO_API_KEY && env.RESEND_API_KEY) {
    problems.add('BREVO_API_KEY/RESEND_API_KEY');
  } else if (env.BREVO_API_KEY || env.RESEND_API_KEY) {
    if (!env.EMAIL_FROM) problems.add('EMAIL_FROM');
    if (env.RESEND_API_KEY && resendTestSender && !env.RESEND_TEST_RECIPIENT)
      problems.add('RESEND_TEST_RECIPIENT');
    if (env.RESEND_TEST_RECIPIENT && !(env.RESEND_API_KEY && resendTestSender))
      problems.add('RESEND_TEST_RECIPIENT');
  } else if (env.SMTP_HOST || env.NODE_ENV === 'production') {
    if (env.RESEND_TEST_RECIPIENT) problems.add('RESEND_TEST_RECIPIENT');
    for (const field of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'EMAIL_FROM'])
      if (!env[field]) problems.add(field);
  } else {
    if (env.RESEND_TEST_RECIPIENT) problems.add('RESEND_TEST_RECIPIENT');
    if (env.SMTP_USER || env.SMTP_PASS || env.EMAIL_FROM) problems.add('SMTP_HOST');
  }
  if (env.EMAIL_FROM && !z.email().safeParse(env.EMAIL_FROM).success) problems.add('EMAIL_FROM');
  if (env.GEOCODER_USER_AGENT && !/[^\s@]+@[^\s@]+\.[^\s@]+/.test(env.GEOCODER_USER_AGENT))
    problems.add('GEOCODER_USER_AGENT');
  if (env.NODE_ENV === 'production') {
    if (!source.APP_URL && !source.RENDER_EXTERNAL_URL) problems.add('APP_URL');
    if (!env.MONGODB_URI) problems.add('MONGODB_URI');
    if (
      appUrl.protocol !== 'https:' &&
      !['localhost', '127.0.0.1', '[::1]'].includes(appUrl.hostname)
    )
      problems.add('APP_URL');
  }
  if (problems.size)
    throw new EnvironmentError(
      `Invalid or missing environment fields: ${[...problems].join(', ')}`,
    );
  return Object.freeze(env);
}
