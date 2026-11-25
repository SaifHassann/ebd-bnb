import { z } from 'zod';
import { paginationSchema, dateOnlySchema } from './schemas.js';
import { CATEGORIES, PROPERTY_TYPES, ROOM_TYPES, AMENITY_GROUPS } from './constants.js';
import { nightRange } from './dates.js';
const count = (max, fallback) => z.coerce.number().int().min(0).max(max).default(fallback);
export const guestShape = {
  adults: z.coerce.number().int().min(1).max(16).default(1),
  children: count(15, 0),
  infants: count(5, 0),
  pets: count(5, 0),
};
const boolean = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true')
  .optional();
function validRange(value, ctx, start, end, optional = false) {
  if (optional && !value[start] && !value[end]) return;
  try {
    nightRange(value[start], value[end]);
  } catch {
    ctx.addIssue({
      code: 'custom',
      path: [end],
      message: 'Choose a checkout after check-in, within 366 nights',
    });
  }
}
export const quoteQuerySchema = z
  .strictObject({ checkIn: dateOnlySchema, checkOut: dateOnlySchema, ...guestShape })
  .superRefine((v, c) => validRange(v, c, 'checkIn', 'checkOut'));
export const calendarQuerySchema = z
  .strictObject({ from: dateOnlySchema, to: dateOnlySchema })
  .superRefine((v, c) => validRange(v, c, 'from', 'to'));
export const destinationsQuerySchema = z.strictObject({
  q: z.string().trim().max(100).default(''),
});
const bbox = z
  .string()
  .transform((v, c) => {
    const coords = v.split(',').map(Number);
    if (
      coords.length !== 4 ||
      !coords.every(Number.isFinite) ||
      coords[0] < -180 ||
      coords[2] > 180 ||
      coords[1] < -90 ||
      coords[3] > 90 ||
      coords[0] >= coords[2] ||
      coords[1] >= coords[3]
    ) {
      c.addIssue({ code: 'custom', message: 'Expected west,south,east,north bounds' });
      return z.NEVER;
    }
    return coords;
  })
  .optional();
export const listingQuerySchema = paginationSchema
  .extend({
    q: z.string().trim().max(100).optional(),
    category: z.enum(CATEGORIES).optional(),
    histogram: boolean,
    checkIn: dateOnlySchema.optional(),
    checkOut: dateOnlySchema.optional(),
    ...guestShape,
    minPrice: z.coerce.number().int().min(0).max(100000000).optional(),
    maxPrice: z.coerce.number().int().min(0).max(100000000).optional(),
    roomType: z.enum(ROOM_TYPES).optional(),
    propertyType: z.enum(PROPERTY_TYPES).optional(),
    bedrooms: count(50, 0),
    beds: count(50, 0),
    bathrooms: z.coerce.number().min(0).max(50).multipleOf(0.5).default(0),
    amenities: z
      .string()
      .transform((v) => v.split(','))
      .pipe(z.array(z.enum(Object.values(AMENITY_GROUPS).flat())).max(30))
      .optional(),
    instantBook: boolean,
    superhost: boolean,
    bbox,
    sort: z
      .enum(['recommended', 'price_asc', 'price_desc', 'rating', 'newest'])
      .default('recommended'),
  })
  .superRefine((v, c) => {
    validRange(v, c, 'checkIn', 'checkOut', true);
    if (v.minPrice !== undefined && v.maxPrice !== undefined && v.minPrice > v.maxPrice)
      c.addIssue({
        code: 'custom',
        path: ['maxPrice'],
        message: 'Maximum price must be at least the minimum',
      });
  });
