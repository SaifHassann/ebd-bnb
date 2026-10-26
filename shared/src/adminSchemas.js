import { z } from 'zod';
import { LISTING_STATUSES } from './constants.js';
import { paginationSchema, objectIdSchema, feeSchema, announcementSchema } from './schemas.js';
export const reasonSchema = z.string().trim().min(3).max(500);
export const reasonBodySchema = z.strictObject({ reason: reasonSchema });
export const modeSchema = z.strictObject({ mode: z.enum(['traveling', 'hosting']) });
export const userStatusSchema = reasonBodySchema.extend({
  status: z.enum(['active', 'suspended']),
});
export const listingStatusSchema = reasonBodySchema.extend({ suspended: z.boolean() });
export const adminUsersQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  role: z.enum(['guest', 'host', 'admin']).optional(),
  status: z.enum(['active', 'suspended', 'deleted']).optional(),
});
export const adminListingsQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  hostId: objectIdSchema.optional(),
  status: z.enum(LISTING_STATUSES).optional(),
});
export const auditQuerySchema = paginationSchema.extend({
  action: z.string().trim().max(100).optional(),
  targetType: z
    .enum(['user', 'listing', 'settings', 'booking', 'report', 'review', 'message'])
    .optional(),
  targetId: z.string().max(100).optional(),
  actorId: objectIdSchema.optional(),
});
export const sessionParamsSchema = z.strictObject({
  id: objectIdSchema,
  sessionId: objectIdSchema,
});
export const noteSchema = z.strictObject({ text: z.string().trim().min(1).max(2000) });
export const settingsSchema = reasonBodySchema
  .extend({
    fees: feeSchema,
    announcement: announcementSchema,
    approvalRequired: z.boolean().optional(),
  })
  .refine(({ announcement }) => !announcement.enabled || announcement.text.length > 0, {
    path: ['announcement', 'text'],
    message: 'Enter an announcement before enabling it',
  });
