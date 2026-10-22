import mongoose from 'mongoose';
import { publicConfigSchema } from '@ebd/shared';
import { readFileSync } from 'node:fs';

const { version } = JSON.parse(
  readFileSync(new URL('../../package.json', import.meta.url), 'utf8'),
);
export function getHealth() {
  const up = mongoose.connection.readyState === 1;
  return {
    status: up ? 'ok' : 'degraded',
    db: up ? 'up' : 'down',
    uptime: Math.floor(process.uptime()),
    version,
  };
}
export function getPublicConfig(env) {
  const stripe = Boolean(
    env.STRIPE_SECRET_KEY && env.STRIPE_PUBLISHABLE_KEY && env.STRIPE_WEBHOOK_SECRET,
  );
  return publicConfigSchema.parse({
    currency: env.CURRENCY,
    fees: {
      guestBps: env.SERVICE_FEE_GUEST_BPS,
      hostBps: env.SERVICE_FEE_HOST_BPS,
      taxBps: env.TAX_BPS,
    },
    features: {
      stripe,
      cloudinary: Boolean(env.CLOUDINARY_URL),
      smtp: Boolean(env.SMTP_HOST),
      google: Boolean(env.GOOGLE_CLIENT_ID),
      uploads: env.NODE_ENV !== 'production' || Boolean(env.CLOUDINARY_URL),
      geocoding: Boolean(env.GEOCODER_USER_AGENT),
    },
    stripePublishableKey: stripe ? env.STRIPE_PUBLISHABLE_KEY : null,
    googleClientId: env.GOOGLE_CLIENT_ID ?? null,
  });
}
