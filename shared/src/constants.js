export const LISTING_STATUSES = ['draft', 'pending_review', 'listed', 'unlisted', 'suspended'];
export const BOOKING_STATUSES = [
  'requested',
  'pending_payment',
  'confirmed',
  'completed',
  'expired',
  'declined',
  'withdrawn',
  'cancelled_by_guest',
  'cancelled_by_host',
  'cancelled_by_admin',
];
export const CANCELLATION_POLICIES = ['flexible', 'moderate', 'strict'];
export const PROPERTY_TYPES = ['apartment', 'house', 'villa', 'guesthouse', 'cabin', 'eco_lodge'];
export const ROOM_TYPES = ['entire', 'private', 'shared'];
export const CATEGORIES = [
  'Beachfront',
  'Nile views',
  'Desert',
  'City',
  'Historic',
  'Amazing pools',
  'Countryside',
  'Trending',
];
export const AMENITY_GROUPS = {
  Essentials: ['wifi', 'kitchen', 'air_conditioning', 'heating', 'washer'],
  Outdoor: ['pool', 'balcony', 'garden', 'parking'],
  Safety: ['smoke_alarm', 'carbon_monoxide_alarm', 'fire_extinguisher', 'first_aid_kit'],
};
export const REPORT_REASONS = ['inaccurate_information', 'safety', 'harassment', 'spam', 'other'];
export const DEFAULT_FEES = { guestBps: 1200, hostBps: 300, taxBps: 0 };
