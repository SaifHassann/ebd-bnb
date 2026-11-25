import { randomBytes, createHash } from 'node:crypto';
import { zonedDateTimeToUtc } from '@ebd/shared';
import { Booking } from '../models/Booking.js';
import { Listing } from '../models/Listing.js';
import { User } from '../models/User.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
import { maskContact } from '../utils/masking.js';
import { inventoryFor, quoteFor } from './availabilityService.js';
import { effectiveSettings } from './settingsService.js';
import { reserveNights } from './reservationService.js';
import { reconcileBookings, reconcileBooking } from './bookingLifecycleService.js';
import { persistBookingEvent, bookingTransaction } from './bookingEventService.js';
import { transitionBooking } from './bookingTransitionService.js';
import { bookingDto, requireParticipant } from './bookingReadService.js';

export function requestIdentity(input) {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}
export function checkInOpen(booking) {
  if (booking.bookedTerms.scheduledCheckInAt <= now())
    throw new AppError(409, 'CHECK_IN_PASSED', 'Scheduled check-in has already started');
}
export function cappedDeadline(hours, checkInAt) {
  return new Date(Math.min(now().getTime() + hours * 3600000, checkInAt.getTime()));
}
export async function lockActiveGuest(id, session) {
  const result = await User.updateOne(
    { _id: id, status: 'active' },
    { $inc: { __v: 1 } },
    { session },
  );
  if (!result.matchedCount)
    throw new AppError(409, 'GUEST_UNAVAILABLE', 'This guest account is unavailable');
}
export async function acquisitionListing(id, session) {
  // This write also contends with host edits, blocks, unlisting and deletion.
  const listing = await Listing.findOneAndUpdate(
    { _id: id, deletedAt: null, status: 'listed' },
    { $inc: { reservationRevision: 1 } },
    { session, returnDocument: 'after' },
  )
    .select('+location')
    .lean();
  if (!listing)
    throw new AppError(409, 'LISTING_UNAVAILABLE', 'This listing cannot accept a new reservation');
  const host = await User.findOneAndUpdate(
    { _id: listing.hostId, status: 'active' },
    { $inc: { __v: 1 } },
    { session, returnDocument: 'after' },
  )
    .select('_id')
    .lean();
  if (!host)
    throw new AppError(409, 'HOST_UNAVAILABLE', 'The host cannot accept a new reservation');
  return listing;
}
export function bookedTermsFor(listing, input) {
  try {
    return {
      title: listing.title,
      photos: listing.photos.map((p) => p.url),
      address: listing.address,
      location: listing.location,
      timezone: listing.timezone,
      checkInFrom: listing.settings.checkInFrom,
      checkInTo: listing.settings.checkInTo,
      checkOut: listing.settings.checkOut,
      scheduledCheckInAt: zonedDateTimeToUtc(
        input.checkIn,
        listing.settings.checkInFrom,
        listing.timezone,
      ),
      scheduledCheckOutAt: zonedDateTimeToUtc(
        input.checkOut,
        listing.settings.checkOut,
        listing.timezone,
      ),
    };
  } catch {
    throw new AppError(
      400,
      'INVALID_STAY_TIME',
      'The scheduled local time does not exist. Choose different dates',
    );
  }
}
function sameRequest(booking, hash) {
  if (booking.requestHash !== hash)
    throw new AppError(
      409,
      'IDEMPOTENCY_CONFLICT',
      'This booking key was already used for different trip details',
    );
  return booking;
}
export async function createBooking(input, key, user, context) {
  const hash = requestIdentity(input),
    identity = { guestId: user._id, idempotencyKey: key };
  await reconcileBookings({ listingId: input.listingId }, context, true);
  let booking;
  try {
    booking = await bookingTransaction(async (session) => {
      const existing = await Booking.findOne(identity).session(session).lean();
      if (existing) return { value: sameRequest(existing, hash) };
      await lockActiveGuest(user._id, session);
      const listing = await acquisitionListing(input.listingId, session);
      if (String(listing.hostId) === String(user._id))
        throw new AppError(403, 'SELF_BOOKING', 'You cannot book your own listing');
      if (!listing.settings.instantBook && !input.messageToHost)
        throw new AppError(400, 'MESSAGE_REQUIRED', 'Introduce your trip to the host');
      const terms = bookedTermsFor(listing, input);
      checkInOpen({ bookedTerms: terms });
      const inventory = (await inventoryFor([listing], input.checkIn, input.checkOut, session)).get(
        String(listing._id),
      );
      const fees = (await effectiveSettings(context.env, session)).fees;
      const price = quoteFor(listing, input, inventory, fees);
      const instant = listing.settings.instantBook;
      const [created] = await Booking.create(
        [
          {
            ...identity,
            requestHash: hash,
            code: `EBD-${randomBytes(5).toString('hex').toUpperCase()}`,
            listingId: listing._id,
            hostId: listing.hostId,
            type: instant ? 'instant' : 'request',
            status: instant ? 'pending_payment' : 'requested',
            checkIn: input.checkIn,
            checkOut: input.checkOut,
            nights: price.nights,
            guests: Object.fromEntries(
              ['adults', 'children', 'infants', 'pets'].map((k) => [k, input[k]]),
            ),
            priceSnapshot: { ...price, currency: context.env.CURRENCY, fees },
            policySnapshot: listing.settings.cancellationPolicy,
            bookedTerms: terms,
            messageToHost: maskContact(input.messageToHost),
            ...(instant
              ? { holdExpiresAt: cappedDeadline(0.25, terms.scheduledCheckInAt) }
              : { requestExpiresAt: cappedDeadline(24, terms.scheduledCheckInAt) }),
            statusHistory: [
              { status: instant ? 'pending_payment' : 'requested', at: now(), by: user._id },
            ],
          },
        ],
        { session },
      );
      if (instant)
        await reserveNights(
          { ...created.toObject(), bookingId: created._id, expiresAt: created.holdExpiresAt },
          session,
        );
      return {
        value: created.toObject(),
        events: [
          await persistBookingEvent(created, session, {
            message: input.messageToHost,
            senderId: user._id,
          }),
        ],
      };
    }, context);
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await Booking.findOne(identity).lean();
    if (!existing) throw new AppError(409, 'DATES_UNAVAILABLE', 'These nights were just reserved');
    booking = sameRequest(existing, hash);
  }
  return bookingDto(booking, user);
}
export async function decideBooking(id, input, user, context) {
  const before = await requireParticipant(id, user);
  if (String(before.hostId) !== String(user._id))
    throw new AppError(403, 'FORBIDDEN', 'Only this reservation’s host can decide');
  await reconcileBookings({ listingId: before.listingId }, context, true);
  const booking = await bookingTransaction(async (session) => {
    const current = await Booking.findById(id).session(session).lean();
    if (current.status !== 'requested')
      throw new AppError(409, 'ILLEGAL_TRANSITION', 'This request is no longer pending');
    checkInOpen(current);
    const fields = {};
    if (input.decision === 'accept') {
      const listing = await acquisitionListing(current.listingId, session);
      const inventory = (
        await inventoryFor([listing], current.checkIn, current.checkOut, session)
      ).get(String(listing._id));
      quoteFor(listing, { ...current, ...current.guests }, inventory, current.priceSnapshot.fees);
      fields.holdExpiresAt = cappedDeadline(24, current.bookedTerms.scheduledCheckInAt);
      await reserveNights({ ...current, bookingId: id, expiresAt: fields.holdExpiresAt }, session);
    }
    const result = await transitionBooking(
      current,
      input.decision === 'accept' ? 'pending_payment' : 'declined',
      session,
      { by: user._id, fields, message: input.message },
    );
    return { value: result.booking, events: [result.event] };
  }, context);
  return bookingDto(booking, user);
}
export async function withdrawBooking(id, user, context) {
  const before = await requireParticipant(id, user);
  if (String(before.guestId) !== String(user._id))
    throw new AppError(403, 'FORBIDDEN', 'Only the guest can withdraw a request');
  await reconcileBooking(id, context);
  const booking = await bookingTransaction(async (session) => {
    const current = await Booking.findById(id).session(session).lean();
    const result = await transitionBooking(current, 'withdrawn', session, { by: user._id });
    return { value: result.booking, events: [result.event] };
  }, context);
  return bookingDto(booking, user);
}
