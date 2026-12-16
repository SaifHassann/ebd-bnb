import mongoose from 'mongoose';
import { effectiveSettings } from './settingsService.js';
import { publicConfigSchema } from '@ebd/shared';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
export function getHealth() {
  const up = mongoose.connection.readyState === 1;
  return {
    status: up ? 'ok' : 'degraded',
    db: up ? 'up' : 'down',
    uptime: Math.floor(process.uptime()),
    version,
  };
}
export async function getPublicConfig(env) {
  const stripe = Boolean(
    env.STRIPE_SECRET_KEY && env.STRIPE_PUBLISHABLE_KEY && env.STRIPE_WEBHOOK_SECRET,
  );
  return publicConfigSchema.parse({
    currency: env.CURRENCY,
    ...(await effectiveSettings(env)),
    features: {
      stripe,
      cloudinary: Boolean(env.CLOUDINARY_URL),
      smtp: !env.RESEND_API_KEY && !env.BREVO_API_KEY && Boolean(env.SMTP_HOST),
      brevo: Boolean(env.BREVO_API_KEY),
      resend: Boolean(env.RESEND_API_KEY),
      google: Boolean(env.GOOGLE_CLIENT_ID),
      uploads: env.NODE_ENV !== 'production' || Boolean(env.CLOUDINARY_URL),
      geocoding: Boolean(env.GEOCODER_USER_AGENT),
    },
    stripePublishableKey: stripe ? env.STRIPE_PUBLISHABLE_KEY : null,
    googleClientId: env.GOOGLE_CLIENT_ID ?? null,
  });
}
