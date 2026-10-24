import mongoose from 'mongoose';
import { recordAudit } from './auditService.js';
import { Listing } from '../models/Listing.js';
import { Booking } from '../models/Booking.js';
import { PriceOverride } from '../models/PriceOverride.js';
import { ReservedNight } from '../models/ReservedNight.js';
import {
  draftListingSchema,
  listingQuality,
  missingListingSteps,
  dateInTimezone,
} from '@ebd/shared';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
import { offsetLocation } from '../utils/publicLocation.js';
const trusted = mongoose.trusted;
export const privateProjection =
  'hostId status reviewFeedback title description propertyType roomType categories capacity amenities address neighbourhood publicLocation timezone photos._id photos.url photos.widths photos.caption photos.order pricing settings houseRules safety ratingSummary publishedAt createdAt updatedAt +location +checkInInstructions';
export function ownerDto(listing) {
  return {
    _id: listing._id,
    hostId: listing.hostId,
    status: listing.status,
    reviewFeedback: listing.reviewFeedback,
    quality: listingQuality(listing),
    missingSteps: missingListingSteps(listing),
    pricePerNight: listing.pricing?.pricePerNight,
    ...Object.fromEntries(
      [
        'title',
        'description',
        'propertyType',
        'roomType',
        'categories',
        'capacity',
        'amenities',
        'address',
        'neighbourhood',
        'location',
        'publicLocation',
        'timezone',
        'pricing',
        'settings',
        'houseRules',
        'safety',
        'ratingSummary',
        'publishedAt',
        'createdAt',
        'updatedAt',
        'checkInInstructions',
      ].map((key) => [key, listing[key]]),
    ),
    photos: listing.photos.map(({ _id, url, widths, caption, order }) => ({
      _id,
      url,
      widths: widths instanceof Map ? Object.fromEntries(widths) : widths,
      caption,
      order,
    })),
  };
}
function auditListing(listing) {
  // Exact addresses/instructions remain out of audit metadata; record public editing context.
  const value = listing.toObject();
  return {
    title: value.title,
    description: value.description,
    status: value.status,
    pricing: value.pricing,
  };
}
export function assertOwner(listing, user) {
  if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  if (String(listing.hostId) !== String(user._id) && !user.roles.includes('admin'))
    throw new AppError(403, 'FORBIDDEN', 'Only the owner or an admin may change this listing');
}
function mergeInput(listing, input, privacySecret) {
  const { pricePerNight, ...fields } = input;
  for (const [key, value] of Object.entries(fields)) {
    if (['pricing', 'settings', 'capacity', 'address', 'houseRules', 'safety'].includes(key))
      for (const [child, entry] of Object.entries(value))
        listing.set(
          `${key}.${child}`,
          key === 'pricing' && child === 'weekendPrice' && entry === null ? undefined : entry,
        );
    else listing.set(key, value);
  }
  if (pricePerNight !== undefined) listing.set('pricing.pricePerNight', pricePerNight);
  if (listing.settings.minNights > listing.settings.maxNights)
    throw new AppError(400, 'VALIDATION_ERROR', 'Please check your input', [
      { path: 'settings.minNights', message: 'Minimum nights must not exceed maximum nights' },
    ]);
  if (fields.location)
    listing.publicLocation = offsetLocation(
      listing._id,
      listing.location.coordinates,
      privacySecret,
    );
}
export async function createListing(input, user, env) {
  const listing = new Listing({ hostId: user._id });
  mergeInput(listing, draftListingSchema.parse(input), env.LOCATION_PRIVACY_SECRET);
  await listing.save();
  return ownerDto(listing.toObject());
}
export async function ownListings(user, { page, limit }) {
  const filter = { hostId: user._id, deletedAt: null };
  const [rows, total] = await Promise.all([
    Listing.find(filter)
      .select(privateProjection)
      .sort({ updatedAt: -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Listing.countDocuments(filter),
  ]);
  return { data: rows.map(ownerDto), total, page, limit };
}
export async function getOwnListing(id, user) {
  const listing = await Listing.findOne({ _id: id, deletedAt: null })
    .select(privateProjection)
    .lean();
  assertOwner(listing, user);
  return ownerDto(listing);
}
export async function updateListing(id, input, user, env) {
  return mongoose.connection.transaction(async (transaction) => {
    const listing = await Listing.findOne({ _id: id, deletedAt: null })
      .select('+location +checkInInstructions')
      .session(transaction);
    assertOwner(listing, user);
    const before = auditListing(listing);
    mergeInput(listing, draftListingSchema.parse(input), env.LOCATION_PRIVACY_SECRET);
    if (listing.status === 'pending_review') listing.status = 'draft';
    if (listing.status === 'listed' && missingListingSteps(listing).length)
      throw new AppError(
        400,
        'LISTING_INCOMPLETE',
        'Unlist before removing required information',
        missingListingSteps(listing),
      );
    await listing.save({ session: transaction });
    if (user.roles.includes('admin') && String(listing.hostId) !== String(user._id))
      await recordAudit(
        user._id,
        'listing.edit',
        'listing',
        id,
        'Admin listing correction',
        before,
        { ...auditListing(listing), fields: Object.keys(input) },
        transaction,
      );
    return ownerDto(listing.toObject());
  });
}
export async function deleteListing(id, user) {
  await mongoose.connection.transaction(async (transaction) => {
    const listing = await Listing.findOne({ _id: id, deletedAt: null }).session(transaction);
    assertOwner(listing, user);
    const active = await Booking.exists({
      listingId: id,
      $or: [
        { status: 'requested', requestExpiresAt: trusted({ $gt: now() }) },
        { status: 'pending_payment', holdExpiresAt: trusted({ $gt: now() }) },
        { status: 'confirmed', 'bookedTerms.scheduledCheckOutAt': trusted({ $gt: now() }) },
      ],
    }).session(transaction);
    if (active)
      throw new AppError(
        409,
        'LISTING_HAS_BOOKINGS',
        'This listing has active requests, payment holds or stays',
      );
    if (user.roles.includes('admin') && String(listing.hostId) !== String(user._id))
      await recordAudit(
        user._id,
        'listing.delete',
        'listing',
        id,
        'Admin listing deletion',
        { status: listing.status },
        { deleted: true },
        transaction,
      );
    const history =
      (await Booking.exists({ listingId: id }).session(transaction)) ||
      (await ReservedNight.exists({
        listingId: id,
        date: trusted({ $lt: dateInTimezone(now(), listing.timezone || 'UTC') }),
      }).session(transaction));
    if (history) {
      listing.deletedAt = now();
      if (listing.status !== 'suspended') listing.status = 'unlisted';
      await listing.save({ session: transaction });
    } else {
      await Listing.deleteOne({ _id: id }, { session: transaction });
      await PriceOverride.deleteMany({ listingId: id }, { session: transaction });
      await ReservedNight.deleteMany({ listingId: id, kind: 'block' }, { session: transaction });
    }
  });
}
