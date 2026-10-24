import { createLocalStorage } from '../providers/storage/local.js';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { missingListingSteps } from '@ebd/shared';
import { Listing } from '../models/Listing.js';
import { processPhoto } from '../providers/storage/images.js';
import { createStorage } from '../providers/storage/index.js';
import { assertOwner, ownerDto } from './listingWriteService.js';
import { AppError } from '../utils/AppError.js';
import { recordAudit } from './auditService.js';
async function mutate(id, user, operation) {
  return mongoose.connection.transaction(async (session) => {
    const listing = await Listing.findOne({ _id: id, deletedAt: null })
      .select('+location +checkInInstructions')
      .session(session);
    assertOwner(listing, user);
    const result = operation(listing);
    if (listing.status === 'listed' && missingListingSteps(listing).length)
      throw new AppError(
        400,
        'LISTING_INCOMPLETE',
        'Keep at least five photos on a published listing',
        missingListingSteps(listing),
      );
    if (listing.status === 'pending_review') listing.status = 'draft';
    listing.photos.forEach((photo, index) => {
      photo.order = index;
    });
    await listing.save({ session });
    if (String(user._id) !== String(listing.hostId))
      await recordAudit(
        user._id,
        'listing.photos',
        'listing',
        id,
        'Admin photo correction',
        {},
        { photoCount: listing.photos.length },
        session,
      );
    return { listing: ownerDto(listing.toObject()), result };
  });
}
export async function addPhoto(id, file, user, env) {
  const owner = await Listing.findOne({ _id: id, deletedAt: null }).select('hostId');
  assertOwner(owner, user);
  const storage = createStorage(env);
  const variants = await processPhoto(file?.buffer);
  const key = `upload-${randomUUID()}`;
  const photo = await storage.save(key, variants);
  try {
    return (
      await mutate(id, user, (listing) => {
        if (listing.photos.length >= 30)
          throw new AppError(400, 'PHOTO_LIMIT', 'A listing may have at most 30 photos');
        listing.photos.push({ ...photo, caption: '', order: listing.photos.length });
      })
    ).listing;
  } catch (error) {
    await storage.remove(key, photo.widths).catch(() => {});
    throw error;
  }
}
export async function orderPhotos(id, input, user) {
  return (
    await mutate(id, user, (listing) => {
      const ids = input.photos.map((p) => p.id);
      if (
        ids.length !== listing.photos.length ||
        new Set(ids).size !== ids.length ||
        ids.some((id) => !listing.photos.id(id))
      )
        throw new AppError(400, 'INVALID_PHOTO_ORDER', 'Include each listing photo exactly once');
      listing.photos = input.photos.map(({ id, caption }) => ({
        ...listing.photos.id(id).toObject(),
        caption,
      }));
    })
  ).listing;
}
export async function removePhoto(id, photoId, user, env) {
  const current = await Listing.findOne({ _id: id, deletedAt: null });
  assertOwner(current, user);
  const original = current.photos.id(photoId);
  if (!original) throw new AppError(404, 'PHOTO_NOT_FOUND', 'Photo not found');
  const storage = original.publicId?.startsWith('upload-')
    ? original.url.startsWith('/uploads/')
      ? createLocalStorage()
      : createStorage(env)
    : null;
  const result = await mutate(id, user, (listing) => {
    const photo = listing.photos.id(photoId);
    if (!photo) throw new AppError(404, 'PHOTO_NOT_FOUND', 'Photo not found');
    const removed = photo.toObject({ flattenMaps: true });
    photo.deleteOne();
    return removed;
  });
  // Seed assets are shared across listings. Only independently owned upload keys can be removed.
  if (result.result.publicId?.startsWith('upload-')) {
    await storage.remove(result.result.publicId, result.result.widths);
  }
  return result.listing;
}
