import mongoose from 'mongoose';
import { Listing } from '../models/Listing.js';
import { User } from '../models/User.js';
import { recordAudit } from './auditService.js';
import { sendEmail } from './emailService.js';
import { AppError } from '../utils/AppError.js';
export async function changeListingStatus(id, input, actor, context) {
  const result = await mongoose.connection.transaction(async (transaction) => {
    const listing = await Listing.findOne({ _id: id, deletedAt: null })
      .select('+suspendedReason')
      .session(transaction);
    if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
    if ((listing.status === 'suspended') === input.suspended)
      throw new AppError(
        409,
        'INVALID_LISTING_STATE',
        'This listing cannot make that status change',
      );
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
    const host = await User.findById(listing.hostId).select('email').session(transaction).lean();
    return {
      listing: { _id: listing._id, title: listing.title, status: listing.status },
      email: host?.email,
    };
  });
  if (result.email)
    await sendEmail(context, result.email, {
      subject: input.suspended
        ? 'Your listing was suspended'
        : 'Your listing suspension was lifted',
      message: `${result.listing.title}: ${input.reason}`,
      link: `${context.env.APP_URL}/hosting/listings`,
      action: 'View listings',
    });
  return result.listing;
}
