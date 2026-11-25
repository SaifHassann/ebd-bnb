import { z } from 'zod';
import { objectIdSchema, paginationSchema } from './schemas.js';

export const REVIEW_CATEGORIES = [
  ['cleanliness', 'Cleanliness'],
  ['accuracy', 'Accuracy'],
  ['checkIn', 'Check-in'],
  ['communication', 'Communication'],
  ['location', 'Location'],
  ['value', 'Value'],
];
const score = z.number().int().min(1).max(5);
const comment = z.string().trim().min(20).max(1000);
export const hostReviewSchema = z.strictObject({
  ratings: z.strictObject({ overall: score }),
  comment,
});
export const guestReviewSchema = z.strictObject({
  ratings: z.strictObject({
    overall: score,
    ...Object.fromEntries(REVIEW_CATEGORIES.map(([key]) => [key, score])),
  }),
  comment,
});
export const reviewSchema = z.union([guestReviewSchema, hostReviewSchema]);
export const reviewResponseSchema = z.strictObject({ text: z.string().trim().min(1).max(1000) });
export const hostingReviewsQuerySchema = paginationSchema.extend({
  tab: z.enum(['received', 'pending', 'written']).default('received'),
});
export const wishlistSchema = z.strictObject({ name: z.string().trim().min(1).max(60) });
export const wishlistListingParamsSchema = z.strictObject({
  id: objectIdSchema,
  listingId: objectIdSchema,
});
export const profileSchema = z.strictObject({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().max(100),
  bio: z.string().trim().max(500),
  languages: z
    .array(z.string().trim().min(1).max(50))
    .max(20)
    .refine(
      (values) => new Set(values.map((value) => value.toLowerCase())).size === values.length,
      'List each language once',
    ),
  homeCity: z.string().trim().max(100),
});
export const profileUpdateSchema = profileSchema
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'Choose a profile field to update');
export const sharedWishlistQuerySchema = paginationSchema.extend({
  token: z.string().regex(/^[a-f0-9]{64}$/),
});
