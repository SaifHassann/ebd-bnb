import mongoose from 'mongoose';
import { addDays, dateInTimezone, nightRange, calculatePrice, parseDateOnly } from '@ebd/shared';
import { ReservedNight } from '../models/ReservedNight.js';
import { PriceOverride } from '../models/PriceOverride.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
import { reconcileBookings } from './bookingLifecycleService.js';

export function bookingBounds(listing) {
  const today = dateInTimezone(now(), listing.timezone);
  const date = parseDateOnly(today);
  const last = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + listing.settings.bookingWindowMonths + 1,
      0,
    ),
  ).getUTCDate();
  const end = new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth() + listing.settings.bookingWindowMonths,
      Math.min(date.getUTCDate(), last),
    ),
  )
    .toISOString()
    .slice(0, 10);
  return { first: addDays(today, listing.settings.advanceNoticeDays), end };
}
export async function inventoryFor(listings, from, to, session = null, context) {
  if (!session && listings.length)
    await reconcileBookings(
      { listingId: mongoose.trusted({ $in: listings.map((l) => l._id) }) },
      context,
    );
  const filter = {
    listingId: mongoose.trusted({ $in: listings.map((l) => l._id) }),
    date: mongoose.trusted({ $gte: from, $lt: to }),
  };
  const [reserved, prices] = await Promise.all([
    ReservedNight.find(filter).session(session).lean(),
    PriceOverride.find(filter).session(session).lean(),
  ]);
  const map = new Map(
    listings.map((l) => [String(l._id), { unavailable: new Set(), overrides: {} }]),
  );
  for (const night of reserved)
    if (night.kind !== 'hold' || !night.expiresAt || night.expiresAt > now())
      map.get(String(night.listingId)).unavailable.add(night.date);
  for (const price of prices) map.get(String(price.listingId)).overrides[price.date] = price.price;
  return map;
}
export function stayError(listing, input, inventory) {
  const nights = nightRange(input.checkIn, input.checkOut);
  if (input.adults + input.children > listing.capacity.guests)
    return ['CAPACITY_EXCEEDED', 'This place cannot accommodate that many guests'];
  if (input.pets && !listing.houseRules?.pets)
    return ['PETS_NOT_ALLOWED', 'This place does not allow pets'];
  if (nights.length < listing.settings.minNights)
    return ['MIN_NIGHTS', `Choose at least ${listing.settings.minNights} nights`];
  if (nights.length > listing.settings.maxNights)
    return ['MAX_NIGHTS', `Choose at most ${listing.settings.maxNights} nights`];
  const bounds = bookingBounds(listing);
  if (input.checkIn < bounds.first)
    return ['ADVANCE_NOTICE', `Check-in must be on or after ${bounds.first}`];
  if (nights.at(-1) > bounds.end)
    return ['OUTSIDE_BOOKING_WINDOW', `Choose nights on or before ${bounds.end}`];
  if (nights.some((date) => inventory.unavailable.has(date)))
    return ['DATES_UNAVAILABLE', 'Some of these nights are unavailable'];
}
export function quoteFor(listing, input, inventory, fees) {
  const error = stayError(listing, input, inventory);
  if (error) throw new AppError(error[0] === 'DATES_UNAVAILABLE' ? 409 : 400, ...error);
  return calculatePrice({
    ...input,
    asOfDate: dateInTimezone(now(), listing.timezone || 'UTC'),
    pricing: listing.pricing,
    overrides: inventory.overrides,
    fees,
  });
}
export function calendarFor(listing, { from, to }, inventory) {
  const bounds = bookingBounds(listing);
  return nightRange(from, to).map((date) => ({
    date,
    available: date >= bounds.first && date <= bounds.end && !inventory.unavailable.has(date),
    price: calculatePrice({
      checkIn: date,
      checkOut: addDays(date, 1),
      pricing: listing.pricing,
      overrides: inventory.overrides,
    }).perNight[0].price,
  }));
}
