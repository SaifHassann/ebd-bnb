import mongoose from 'mongoose';
import { missingListingSteps } from '@ebd/shared';
import { Listing } from '../models/Listing.js';
import { User } from '../models/User.js';
import { assertOwner, ownerDto, privateProjection } from './listingWriteService.js';
import { effectiveSettings } from './settingsService.js';
import { recordAudit } from './auditService.js';
import { selfUser, selfUserProjection } from '../utils/userDto.js';
import { AppError } from '../utils/AppError.js';
import { persistNotification, deliverNotification } from './notificationService.js';
import { now } from '../utils/clock.js';
function complete(listing) {
  const missing = missingListingSteps(listing);
  if (missing.length)
    throw new AppError(
      400,
      'LISTING_INCOMPLETE',
      'Complete these steps before publication',
      missing,
    );
}
async function grantHost(id, session) {
  return User.findOneAndUpdate(
    { _id: id, status: 'active', emailVerifiedAt: mongoose.trusted({ $ne: null }) },
    { $addToSet: { roles: 'host' }, $set: { preferredMode: 'hosting', modeChosenAt: now() } },
    { returnDocument: 'after', session },
  ).select(selfUserProjection);
}
export async function publication(id, user, env, publish) {
  return mongoose.connection.transaction(async (session) => {
    const listing = await Listing.findOne({ _id: id, deletedAt: null })
      .select('+location +checkInInstructions')
      .session(session);
    assertOwner(listing, user);
    if (listing.status === 'suspended')
      throw new AppError(409, 'LISTING_SUSPENDED', 'An admin must restore this listing first');
    const before = { status: listing.status };
    let account = await User.findById(user._id).select(selfUserProjection).session(session);
    if (publish) {
      complete(listing);
      if (['listed', 'pending_review'].includes(listing.status))
        throw new AppError(
          409,
          'ALREADY_PUBLISHED',
          'This listing is already published or awaiting review',
        );
      const { approvalRequired } = await effectiveSettings(env, session);
      listing.status = approvalRequired ? 'pending_review' : 'listed';
      listing.reviewFeedback = undefined;
      if (!approvalRequired) {
        const owner = await grantHost(listing.hostId, session);
        if (!owner)
          throw new AppError(409, 'HOST_UNAVAILABLE', 'The owner must be active and verified');
        if (String(user._id) === String(owner._id)) account = owner;
        listing.publishedAt ??= now();
      }
    } else listing.status = 'unlisted';
    await listing.save({ session });
    await recordAudit(
      user._id,
      publish ? 'listing.publication' : 'listing.unlist',
      'listing',
      id,
      publish ? 'Owner publication request' : 'Unlisted by owner or admin',
      before,
      { status: listing.status },
      session,
    );
    return { listing: ownerDto(listing.toObject()), user: selfUser(account) };
  });
}
export async function reviewQueue({ page, limit }) {
  const filter = { status: 'pending_review', deletedAt: null };
  const [rows, total] = await Promise.all([
    Listing.find(filter)
      .select(privateProjection)
      .sort({ updatedAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Listing.countDocuments(filter),
  ]);
  return { data: rows.map(ownerDto), total, page, limit };
}
export async function reviewListing(id, input, actor, context) {
  const result = await mongoose.connection.transaction(async (session) => {
    const listing = await Listing.findOne({ _id: id, deletedAt: null })
      .select('+location +checkInInstructions')
      .session(session);
    if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
    if (listing.status !== 'pending_review')
      throw new AppError(409, 'NOT_PENDING_REVIEW', 'This listing is no longer awaiting review');
    if (input.decision === 'approve') {
      complete(listing);
      if (!(await grantHost(listing.hostId, session)))
        throw new AppError(409, 'HOST_UNAVAILABLE', 'The owner must be active and verified');
      listing.status = 'listed';
      listing.publishedAt ??= now();
    } else listing.status = 'draft';
    listing.reviewFeedback = input.reason;
    await listing.save({ session });
    await recordAudit(
      actor._id,
      `listing.${input.decision}`,
      'listing',
      id,
      input.reason,
      { status: 'pending_review' },
      { status: listing.status },
      session,
    );
    const notification = await persistNotification(
      {
        userId: listing.hostId,
        type: input.decision === 'approve' ? 'listing_approved' : 'listing_rejected',
        title:
          input.decision === 'approve' ? 'Your listing was approved' : 'Your listing needs changes',
        body: `${listing.title}: ${input.reason}`,
        link: '/hosting/listings',
      },
      session,
    );
    return { listing: ownerDto(listing.toObject()), notification };
  });
  await deliverNotification(result.notification, context);
  return result.listing;
}
