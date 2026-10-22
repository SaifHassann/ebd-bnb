import { z } from 'zod';

export const emptyQuerySchema = z.strictObject({});
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Expected a valid ObjectId');
export const paginationSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
const bps = z.number().int().min(0).max(10000);
export const publicConfigSchema = z.strictObject({
  currency: z.string().regex(/^[A-Z]{3}$/),
  fees: z.strictObject({ guestBps: bps, hostBps: bps, taxBps: bps }),
  features: z.strictObject({
    stripe: z.boolean(),
    cloudinary: z.boolean(),
    smtp: z.boolean(),
    google: z.boolean(),
    uploads: z.boolean(),
    geocoding: z.boolean(),
  }),
  stripePublishableKey: z.string().nullable(),
  googleClientId: z.string().nullable(),
});
