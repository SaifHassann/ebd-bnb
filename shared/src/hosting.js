import { z } from 'zod';
import { dateOnlySchema, objectIdSchema, paginationSchema } from './schemas.js';
import { nightRange } from './dates.js';
export const WIZARD_STEPS = [
  ['property', 'Property type'],
  ['location', 'Location'],
  ['capacity', 'Capacity'],
  ['amenities', 'Amenities'],
  ['photos', 'Photos'],
  ['basics', 'Title and description'],
  ['pricing', 'Pricing'],
  ['settings', 'Booking settings'],
  ['review', 'Review and publish'],
];
const rulesComplete = (listing) =>
  ['pets', 'smoking', 'events'].every((key) => typeof listing.houseRules?.[key] === 'boolean');
export function missingListingSteps(listing) {
  const checks = {
    property: listing.propertyType && listing.roomType,
    location:
      listing.address?.line1 &&
      listing.address?.city &&
      listing.address?.country &&
      listing.location?.coordinates?.length === 2 &&
      listing.timezone,
    capacity: ['guests', 'bedrooms', 'beds', 'bathrooms'].every((key) =>
      Number.isFinite(listing.capacity?.[key]),
    ),
    photos: listing.photos?.length >= 5,
    basics: listing.title?.trim() && listing.description?.trim(),
    pricing:
      Number.isSafeInteger(listing.pricing?.pricePerNight) && listing.pricing.pricePerNight > 0,
    settings:
      rulesComplete(listing) &&
      listing.settings?.cancellationPolicy &&
      ['smokeAlarm', 'carbonMonoxideAlarm', 'exteriorCamera'].every(
        (key) => typeof listing.safety?.[key] === 'boolean',
      ) &&
      (!listing.safety?.exteriorCamera || listing.safety?.cameraDetails?.trim()),
  };
  return WIZARD_STEPS.filter(([step]) => step in checks && !checks[step]).map(([step, title]) => ({
    path: step,
    step,
    message: `Complete ${title.toLowerCase()}`,
  }));
}
// Recommendations never replace the five-photo publication minimum. Weights total 100.
export function listingQuality(listing) {
  const checklist = [
    {
      step: 'photos',
      label: 'Add at least 8 photos',
      weight: 20,
      complete: listing.photos?.length >= 8,
    },
    {
      step: 'photos',
      label: 'Choose a cover (first photo)',
      weight: 10,
      complete: Boolean(listing.photos?.[0]?.url),
    },
    {
      step: 'basics',
      label: 'Write at least 300 description characters',
      weight: 25,
      complete: (listing.description?.trim().length ?? 0) >= 300,
    },
    {
      step: 'amenities',
      label: 'Choose at least 10 amenities',
      weight: 15,
      complete: new Set(listing.amenities ?? []).size >= 10,
    },
    {
      step: 'settings',
      label: 'Set your house rules',
      weight: 15,
      complete: rulesComplete(listing),
    },
    {
      step: 'pricing',
      label: 'Set a nightly price',
      weight: 15,
      complete:
        Number.isSafeInteger(listing.pricing?.pricePerNight) && listing.pricing.pricePerNight > 0,
    },
  ].map((item) => ({ ...item, complete: Boolean(item.complete) }));
  return {
    score: checklist.reduce((sum, item) => sum + (item.complete ? item.weight : 0), 0),
    checklist,
  };
}
export const photoParamsSchema = z.strictObject({ id: objectIdSchema, photoId: objectIdSchema });
export const photoOrderSchema = z.strictObject({
  photos: z
    .array(z.strictObject({ id: objectIdSchema, caption: z.string().trim().max(200) }))
    .min(1)
    .max(30),
});
export const hostCalendarSchema = z
  .strictObject({ start: dateOnlySchema, end: dateOnlySchema })
  .refine(
    ({ start, end }) => {
      try {
        nightRange(start, end);
        return true;
      } catch {
        return false;
      }
    },
    { message: 'Choose a range of 1–366 nights', path: ['end'] },
  );
export const calendarEditSchema = hostCalendarSchema
  .safeExtend({
    action: z.enum(['block', 'unblock', 'price', 'reset_price']),
    price: z.number().int().min(0).max(100000000).optional(),
  })
  .refine((v) => v.action !== 'price' || v.price !== undefined, {
    path: ['price'],
    message: 'Enter a price in cents',
  });
export const feedQuerySchema = z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/) });
export const geocodeQuerySchema = z.strictObject({ q: z.string().trim().min(3).max(250) });
export const listingReviewSchema = z.strictObject({
  decision: z.enum(['approve', 'reject']),
  reason: z.string().trim().min(3).max(500),
});

export const multiCalendarSchema = hostCalendarSchema.safeExtend(paginationSchema.shape);
