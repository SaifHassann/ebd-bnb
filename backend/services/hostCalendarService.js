import mongoose from 'mongoose';
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { addDays, nightRange, dateInTimezone, calculatePrice } from '@ebd/shared';
import { Listing } from '../models/Listing.js';
import { ReservedNight } from '../models/ReservedNight.js';
import { PriceOverride } from '../models/PriceOverride.js';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { assertOwner } from './listingWriteService.js';
import { recordAudit } from './auditService.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
import { reconcileBookings } from './bookingLifecycleService.js';
const trusted = mongoose.trusted;
async function owned(id, user, session = null) {
  const listing = await Listing.findOne({ _id: id, deletedAt: null }).session(session);
  assertOwner(listing, user);
  return listing;
}
export async function hostCalendar(id, { start, end }, user, context) {
  const listing = await owned(id, user);
  await reconcileBookings({ listingId: id }, context);
  const filter = { listingId: id, date: trusted({ $gte: start, $lt: end }) };
  const [reserved, overrides] = await Promise.all([
    ReservedNight.find(filter).lean(),
    PriceOverride.find(filter).lean(),
  ]);
  const bookings = await Booking.find({
    _id: trusted({ $in: reserved.filter((r) => r.kind === 'booking').map((r) => r.bookingId) }),
  })
    .select('guestId')
    .lean();
  const guests = await User.find({ _id: trusted({ $in: bookings.map((b) => b.guestId) }) })
    .select('firstName')
    .lean();
  const names = new Map(guests.map((g) => [String(g._id), g.firstName]));
  const bookingNames = new Map(
    bookings.map((b) => [String(b._id), names.get(String(b.guestId)) ?? 'Guest']),
  );
  const inventory = new Map(
    reserved
      .filter((r) => r.kind !== 'hold' || !r.expiresAt || r.expiresAt > now())
      .map((r) => [r.date, r]),
  );
  const prices = Object.fromEntries(overrides.map((p) => [p.date, p.price]));
  const today = dateInTimezone(now(), listing.timezone || 'UTC');
  return {
    listingId: listing._id,
    isOwner: String(listing.hostId) === String(user._id),
    title: listing.title || 'Untitled listing',
    today,
    nights: nightRange(start, end).map((date) => {
      const reserved = inventory.get(date);
      return {
        date,
        kind: reserved?.kind ?? 'available',
        guestName:
          reserved?.kind === 'booking' ? bookingNames.get(String(reserved.bookingId)) : undefined,
        bookingId: reserved?.kind === 'booking' ? reserved.bookingId : undefined,
        readOnly: date < today || ['booking', 'hold'].includes(reserved?.kind),
        customPrice: prices[date] !== undefined,
        price:
          listing.pricing?.pricePerNight === undefined
            ? null
            : calculatePrice({
                checkIn: date,
                checkOut: addDays(date, 1),
                pricing: listing.pricing,
                overrides: prices,
              }).perNight[0].price,
      };
    }),
  };
}
export async function editCalendar(id, input, user, context) {
  await owned(id, user);
  await reconcileBookings({ listingId: id }, context, true);
  try {
    await mongoose.connection.transaction(async (session) => {
      const listing = await owned(id, user, session);
      if (input.start < dateInTimezone(now(), listing.timezone || 'UTC'))
        throw new AppError(400, 'PAST_DATES', 'Past calendar nights are read-only');
      const filter = { listingId: id, date: trusted({ $gte: input.start, $lt: input.end }) };
      const conflicts = await ReservedNight.find(filter).session(session);
      if (
        conflicts.some(
          (r) => r.kind !== 'block' && (r.kind !== 'hold' || !r.expiresAt || r.expiresAt > now()),
        )
      )
        throw new AppError(409, 'DATES_UNAVAILABLE', 'Booked or held nights cannot be edited');
      // Only future expired holds can be reclaimed here. Historical inventory is never removed.
      await ReservedNight.deleteMany(
        { ...filter, kind: 'hold', expiresAt: trusted({ $lte: now() }) },
        { session },
      );
      if (input.action === 'unblock')
        await ReservedNight.deleteMany({ ...filter, kind: 'block' }, { session });
      if (input.action === 'reset_price') await PriceOverride.deleteMany(filter, { session });
      for (const date of nightRange(input.start, input.end)) {
        if (input.action === 'block')
          await ReservedNight.updateOne(
            { listingId: id, date },
            { $setOnInsert: { kind: 'block' } },
            { upsert: true, session },
          );
        if (input.action === 'price')
          await PriceOverride.updateOne(
            { listingId: id, date },
            { $set: { price: input.price } },
            { upsert: true, runValidators: true, session },
          );
      }
      // A listing write serializes overlapping calendar operations with publication/photo edits.
      listing.updatedAt = now();
      listing.markModified('updatedAt');
      await listing.save({ session });
      if (String(user._id) !== String(listing.hostId))
        await recordAudit(
          user._id,
          'listing.calendar',
          'listing',
          id,
          'Admin calendar correction',
          {},
          input,
          session,
        );
    });
  } catch (error) {
    if (error.code === 11000)
      throw new AppError(409, 'DATES_UNAVAILABLE', 'These nights were just reserved');
    throw error;
  }
  return hostCalendar(id, input, user, context);
}
export async function multiCalendar(input, user, context) {
  if (!user.roles.some((r) => ['host', 'admin'].includes(r)))
    throw new AppError(403, 'FORBIDDEN', 'Publish your first listing to use the host calendar');
  const filter = { hostId: user._id, deletedAt: null };
  const [listings, total] = await Promise.all([
    Listing.find(filter)
      .sort({ title: 1, _id: 1 })
      .skip((input.page - 1) * input.limit)
      .limit(input.limit)
      .select('_id')
      .lean(),
    Listing.countDocuments(filter),
  ]);
  return {
    data: await Promise.all(listings.map((l) => hostCalendar(l._id, input, user, context))),
    page: input.page,
    limit: input.limit,
    total,
  };
}
const tokenHash = (token) => createHash('sha256').update(token).digest('hex');
export async function rotateCalendarToken(id, user, env) {
  const token = randomBytes(32).toString('hex');
  await mongoose.connection.transaction(async (session) => {
    const listing = await owned(id, user, session);
    listing.calendarTokenHash = tokenHash(token);
    await listing.save({ session });
    await recordAudit(
      user._id,
      'listing.calendar-token',
      'listing',
      id,
      'Generated or rotated calendar access',
      {},
      { rotated: true },
      session,
    );
  });
  return { url: `${env.APP_URL}/api/listings/${id}/calendar.ics?token=${token}` };
}
export async function calendarFeed(id, token) {
  const listing = await Listing.findOne({ _id: id, deletedAt: null })
    .select('+calendarTokenHash')
    .lean();
  if (
    !listing?.calendarTokenHash ||
    !timingSafeEqual(
      Buffer.from(listing.calendarTokenHash, 'hex'),
      Buffer.from(tokenHash(token), 'hex'),
    )
  )
    throw new AppError(404, 'CALENDAR_NOT_FOUND', 'Calendar not found');
  const nights = await ReservedNight.find({
    listingId: id,
    kind: trusted({ $in: ['booking', 'block'] }),
  })
    .sort({ date: 1 })
    .select('date createdAt')
    .lean();
  const stamp = (value) =>
    value
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}/, '');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    "PRODID:-//ebd bn'b//Availability//EN",
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ];
  for (const night of nights)
    lines.push(
      'BEGIN:VEVENT',
      `UID:${id}-${night.date}@ebd-bnb`,
      `DTSTAMP:${stamp(night.createdAt)}`,
      `DTSTART;VALUE=DATE:${night.date.replaceAll('-', '')}`,
      `DTEND;VALUE=DATE:${addDays(night.date, 1).replaceAll('-', '')}`,
      'SUMMARY:Unavailable',
      'TRANSP:OPAQUE',
      'END:VEVENT',
    );
  return [...lines, 'END:VCALENDAR', ''].join('\r\n');
}
