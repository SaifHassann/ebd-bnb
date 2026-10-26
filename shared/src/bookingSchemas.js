import { z } from 'zod';
import { quoteQuerySchema } from './searchSchemas.js';
import { objectIdSchema, paginationSchema } from './schemas.js';
import { REPORT_REASONS } from './constants.js';
export const bookingInputSchema = z.preprocess(
  (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    const ignored = [
      'total',
      'priceSnapshot',
      'policySnapshot',
      'bookedTerms',
      'guestId',
      'hostId',
      'status',
      'payment',
      'roles',
    ];
    return Object.fromEntries(Object.entries(value).filter(([key]) => !ignored.includes(key)));
  },
  quoteQuerySchema.safeExtend({
    listingId: objectIdSchema,
    messageToHost: z.string().trim().max(2000).default(''),
  }),
);
export const idempotencyHeadersSchema = z.object({
  'idempotency-key': z
    .string()
    .regex(/^[A-Za-z0-9_-]{8,128}$/, 'Supply an 8–128 character Idempotency-Key'),
});
export const bookingQuerySchema = paginationSchema.extend({
  role: z.enum(['guest', 'host']).default('guest'),
  tab: z
    .enum(['upcoming', 'past', 'cancelled', 'pending', 'current', 'completed'])
    .default('upcoming'),
});
export const decisionSchema = z.strictObject({
  decision: z.enum(['accept', 'decline']),
  message: z.string().trim().max(2000).default(''),
});
export const userBookingsQuerySchema = paginationSchema.extend({
  role: z.enum(['guest', 'host']).default('guest'),
});
export const cancellationSchema = z.strictObject({
  version: z.string().regex(/^[a-f0-9]{64}$/),
  reason: z.string().trim().min(3).max(1000),
});
export const simulatedParamsSchema = z.strictObject({
  paymentId: z.string().regex(/^sim_[a-f0-9]{24}$/),
});
export const testCardSchema = z.strictObject({
  cardNumber: z
    .string()
    .max(24)
    .transform((v) => v.replaceAll(' ', ''))
    .refine(
      (v) => ['4242424242424242', '4000000000000002', '4000000000009995'].includes(v),
      'Use a test card',
    ),
});
export const messageSchema = z.strictObject({ body: z.string().trim().min(1).max(2000) });
export const messagesQuerySchema = z.strictObject({
  before: objectIdSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
export const notificationReadSchema = z
  .strictObject({
    all: z.boolean().optional(),
    ids: z.array(objectIdSchema).min(1).max(50).optional(),
  })
  .refine((v) => (v.all === true ? !v.ids : Boolean(v.ids)), 'Choose ids or all');
export const guidebookSchema = z.strictObject({
  wifiName: z.string().trim().max(100).default(''),
  wifiPassword: z.string().max(100).default(''),
  houseManual: z.string().trim().max(5000).default(''),
  recommendations: z.string().trim().max(5000).default(''),
});
export const reportSchema = z.strictObject({
  targetType: z.enum(['listing', 'user', 'message', 'review']),
  targetId: objectIdSchema,
  bookingId: objectIdSchema.optional(),
  reason: z.enum(REPORT_REASONS),
  details: z.string().trim().min(10).max(2000),
});
