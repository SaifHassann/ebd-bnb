import { z } from 'zod';
import { CATEGORIES } from './constants.js';
import { parseDateOnly } from './dates.js';

export const emptyQuerySchema = z.strictObject({});
export const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, 'Expected a valid ObjectId');
export const paginationSchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export const listingQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  category: z.enum(CATEGORIES).optional(),
});
export const listingIdParamsSchema = z.strictObject({ id: objectIdSchema });
export const emailSchema = z.email().trim().toLowerCase();
export const dateOnlySchema = z.string().refine((value) => {
  try {
    parseDateOnly(value);
    return true;
  } catch {
    return false;
  }
}, 'Expected a valid YYYY-MM-DD date');
const bps = z.number().int().min(0).max(10000);
export const feeSchema = z.strictObject({ guestBps: bps, hostBps: bps, taxBps: bps });
export const announcementSchema = z.strictObject({
  enabled: z.boolean(),
  text: z.string().trim().max(500),
});
export const publicConfigSchema = z.strictObject({
  currency: z.string().regex(/^[A-Z]{3}$/),
  fees: feeSchema,
  announcement: announcementSchema.default({ enabled: false, text: '' }),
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
