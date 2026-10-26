import { z } from 'zod';
import { objectIdSchema, paginationSchema } from './schemas.js';

export const QUICK_REPLY_PLACEHOLDERS = ['guestFirstName', 'checkIn', 'listingTitle'];
export const NOTIFICATION_TYPES = [
  'booking_requested',
  'booking_confirmed',
  'booking_declined',
  'booking_expired',
  'booking_cancelled',
  'payment_failed',
  'new_message',
  'review_received',
  'review_published',
  'review_reminder',
  'listing_suspended',
  'security_alert',
  'booking_updated',
  'report_updated',
  'listing_approved',
  'listing_rejected',
  'listing_restored',
];
export const conversationInputSchema = z.strictObject({
  listingId: objectIdSchema,
  message: z.string().trim().min(1).max(2000),
});
export const conversationsQuerySchema = paginationSchema.extend({
  role: z.enum(['all', 'guest', 'host']).default('all'),
});
export const notificationPreferencesSchema = z.strictObject({
  booking: z.boolean(),
  messages: z.boolean(),
  reviews: z.boolean(),
});
export const quickReplySchema = z.strictObject({
  name: z.string().trim().min(1).max(80),
  body: z
    .string()
    .trim()
    .min(1)
    .max(2000)
    .refine(
      (value) => !/[{}]/.test(value.replace(/\{(guestFirstName|checkIn|listingTitle)\}/g, '')),
      'Use only {guestFirstName}, {checkIn} and {listingTitle} placeholders',
    ),
});
export const quickReplyPreviewSchema = z.strictObject({ conversationId: objectIdSchema });
export const scheduledMessageSchema = z.strictObject({
  bookingId: objectIdSchema,
  quickReplyId: objectIdSchema,
  daysBefore: z.number().int().min(0).max(30),
});
export const scheduledMessageCreateSchema = scheduledMessageSchema.extend({
  previewVersion: z.string().regex(/^[a-f0-9]{64}$/),
});
export const scheduledMessagesQuerySchema = paginationSchema.extend({
  tab: z.enum(['upcoming', 'history']).default('upcoming'),
});
export function substituteQuickReply(body, values) {
  return body.replace(/\{(guestFirstName|checkIn|listingTitle)\}/g, (_match, key) => values[key]);
}
