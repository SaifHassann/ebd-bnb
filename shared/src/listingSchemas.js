import { z } from 'zod';
import {
  PROPERTY_TYPES,
  ROOM_TYPES,
  CATEGORIES,
  AMENITY_GROUPS,
  CANCELLATION_POLICIES,
} from './constants.js';
const text = (max) => z.string().trim().max(max);
const cents = z.number().int().min(0).max(100000000);
const bps = z.number().int().min(0).max(10000);
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const partial = (shape) => z.strictObject(shape).partial();
export const listingFields = {
  title: text(50),
  description: text(500),
  propertyType: z.enum(PROPERTY_TYPES),
  roomType: z.enum(ROOM_TYPES),
  categories: z.array(z.enum(CATEGORIES)).max(3),
  amenities: z.array(z.enum(Object.values(AMENITY_GROUPS).flat())).max(30),
  capacity: partial({
    guests: z.number().int().min(1).max(16),
    bedrooms: z.number().int().min(0).max(50),
    beds: z.number().int().min(1).max(50),
    bathrooms: z.number().min(0).max(50).multipleOf(0.5),
  }),
  address: partial({
    line1: text(200),
    city: text(100),
    region: text(100),
    country: text(100),
    postalCode: text(20),
  }),
  neighbourhood: text(100),
  timezone: z
    .string()
    .max(100)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, 'Choose a valid IANA timezone'),
  location: z.strictObject({
    type: z.literal('Point'),
    coordinates: z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]),
  }),
  pricePerNight: cents,
  pricing: partial({
    pricePerNight: cents,
    weekendPrice: cents.nullable(),
    cleaningFee: cents,
    weeklyDiscountBps: bps,
    monthlyDiscountBps: bps,
    earlyBirdDays: z.number().int().min(0).max(366),
    earlyBirdDiscountBps: bps,
    lastMinuteDays: z.number().int().min(0).max(366),
    lastMinuteDiscountBps: bps,
  }),
  settings: partial({
    instantBook: z.boolean(),
    minNights: z.number().int().min(1).max(366),
    maxNights: z.number().int().min(1).max(366),
    advanceNoticeDays: z.number().int().min(0).max(7),
    bookingWindowMonths: z.union([z.literal(3), z.literal(6), z.literal(12)]),
    checkInFrom: time,
    checkInTo: time,
    checkOut: time,
    cancellationPolicy: z.enum(CANCELLATION_POLICIES),
  }),
  houseRules: partial({
    pets: z.boolean(),
    smoking: z.boolean(),
    events: z.boolean(),
    quietHours: text(100),
    additional: text(500),
  }),
  safety: partial({
    smokeAlarm: z.boolean(),
    carbonMonoxideAlarm: z.boolean(),
    exteriorCamera: z.boolean(),
    cameraDetails: text(500),
  }),
  checkInInstructions: text(2000),
};
const protectedFields = new Set([
  '_id',
  'hostId',
  'status',
  'ratingSummary',
  'publicLocation',
  'publishedAt',
  'deletedAt',
  'priorStatus',
  'suspendedReason',
  'photos',
  'createdAt',
  'updatedAt',
  '__v',
]);
export const draftListingSchema = z.preprocess(
  (value) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).filter(([key]) => !protectedFields.has(key)));
  },
  z
    .strictObject(listingFields)
    .partial()
    .superRefine((value, ctx) => {
      if (
        value.pricePerNight !== undefined &&
        value.pricing?.pricePerNight !== undefined &&
        value.pricePerNight !== value.pricing.pricePerNight
      )
        ctx.addIssue({
          code: 'custom',
          path: ['pricePerNight'],
          message: 'Conflicting nightly prices',
        });
      if (value.settings?.minNights > value.settings?.maxNights)
        ctx.addIssue({
          code: 'custom',
          path: ['settings.minNights'],
          message: 'Minimum nights must not exceed maximum nights',
        });
    }),
);
