import mongoose from 'mongoose';
import { Listing } from '../models/Listing.js';
import { recordAudit } from './auditService.js';
import { persistNotification, deliverNotification } from './notificationService.js';
import { AppError } from '../utils/AppError.js';
export async function changeListingStatusInTransaction(
  id,
  input,
  actor,
  transaction,
  reportId = undefined,
) {
  const listing = await Listing.findOne({ _id: id, deletedAt: null })
    .select('+suspendedReason')
    .session(transaction);
  if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  if ((listing.status === 'suspended') === input.suspended)
    throw new AppError(409, 'INVALID_LISTING_STATE', 'This listing cannot make that status change');
  const before = { status: listing.status };
  if (input.suspended) {
    listing.priorStatus = listing.status;
    listing.status = 'suspended';
    listing.suspendedReason = input.reason;
  } else {
    listing.status = listing.priorStatus ?? 'unlisted';
    listing.priorStatus = undefined;
    listing.suspendedReason = undefined;
  }
  listing.moderationReportId = reportId;
  await listing.save({ session: transaction });
  await recordAudit(
    actor._id,
    'listing.status',
    'listing',
    id,
    input.reason,
    before,
    { status: listing.status },
    transaction,
  );
  const notification = await persistNotification(
    {
      userId: listing.hostId,
      type: input.suspended ? 'listing_suspended' : 'listing_restored',
      title: input.suspended ? 'Your listing was suspended' : 'Your listing suspension was lifted',
      body: `${listing.title}: ${input.reason}`,
      link: '/hosting/listings',
    },
    transaction,
  );
  return {
    listing: { _id: listing._id, title: listing.title, status: listing.status },
    notification,
  };
}
export async function changeListingStatus(id, input, actor, context) {
  const result = await mongoose.connection.transaction((transaction) =>
    changeListingStatusInTransaction(id, input, actor, transaction),
  );
  await deliverNotification(result.notification, context);
  return result.listing;
}
