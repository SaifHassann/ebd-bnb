import { z } from 'zod';
import { objectIdSchema, paginationSchema, dateOnlySchema } from './schemas.js';
import { reasonSchema } from './adminSchemas.js';
import { BOOKING_STATUSES } from './constants.js';
export const earningsQuerySchema = paginationSchema.extend({
  year: z.coerce.number().int().min(2000).max(2200).optional(),
  listingId: objectIdSchema.optional(),
});
export const insightsQuerySchema = paginationSchema.extend({
  days: z.coerce
    .number()
    .pipe(z.union([z.literal(30), z.literal(90)]))
    .default(30),
  listingId: objectIdSchema.optional(),
});
export const analyticsQuerySchema = z
  .strictObject({
    from: dateOnlySchema.optional(),
    to: dateOnlySchema.optional(),
  })
  .refine((v) => Boolean(v.from) === Boolean(v.to), 'Supply both dates')
  .refine(
    (v) => !v.from || (v.from <= v.to && new Date(v.to) - new Date(v.from) < 366 * 86400000),
    'Choose an ordered range of at most 366 days',
  );
export const payoutPreferencesSchema = z.strictObject({
  method: z.enum(['demo_wallet', 'demo_transfer']),
  schedule: z.enum(['daily', 'weekly', 'monthly']),
});
export const adminBookingsQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  status: z.enum(BOOKING_STATUSES).optional(),
});
export const goodwillRefundSchema = z.strictObject({
  amount: z.number().int().positive().safe(),
  expectedRevision: z.number().int().nonnegative(),
  reason: reasonSchema,
});
export const adminReportsQuerySchema = paginationSchema.extend({
  status: z.enum(['open', 'resolved', 'dismissed']).optional(),
  targetType: z.enum(['listing', 'user', 'review', 'message']).optional(),
});
export const userReportsQuerySchema = paginationSchema.extend({
  relation: z.enum(['filed', 'against']).default('filed'),
});
export const reportDecisionSchema = z.strictObject({
  status: z.enum(['resolved', 'dismissed']),
  reason: reasonSchema,
});
export const reportModerationSchema = z.strictObject({
  action: z.enum(['apply', 'restore']),
  reason: reasonSchema,
});
