import { User } from '../models/User.js';
import mongoose from 'mongoose';
import { REVIEW_CATEGORIES } from '@ebd/shared';
import { Review } from '../models/Review.js';
import { Booking } from '../models/Booking.js';
import { Listing } from '../models/Listing.js';
import { Notification } from '../models/BookingCommunication.js';
import { now } from '../utils/clock.js';
import { deliverNotification } from './notificationService.js';
const trusted = mongoose.trusted;

export function summarizeListingRatings(reviews) {
  const average = (key) =>
    reviews.length
      ? reviews.reduce((sum, review) => sum + review.ratings[key], 0) / reviews.length
      : 0;
  return {
    avg: average('overall'),
    count: reviews.length,
    categories: Object.fromEntries(REVIEW_CATEGORIES.map(([key]) => [key, average(key)])),
  };
}

export async function recomputeRatingSummary(listingId, session = null) {
  const reviews = await Review.find({
    listingId,
    direction: 'guest_to_listing',
    publishedAt: trusted({ $lte: now() }),
    hiddenAt: null,
  })
    .select('ratings')
    .session(session)
    .lean();
  const summary = summarizeListingRatings(reviews);
  await Listing.updateOne({ _id: listingId }, { $set: { ratingSummary: summary } }, { session });
  return summary;
}

export async function publishBookingReviews(booking, session) {
  const reviews = await Review.find({ bookingId: booking._id }).session(session).lean();
  if (reviews.length < 2 && booking.reviewWindowClosesAt > now()) return [];
  const unpublished = reviews.filter((review) => !review.publishedAt);
  if (!unpublished.length) return [];
  await Review.updateMany(
    { bookingId: booking._id, publishedAt: null },
    { $set: { publishedAt: now() } },
    { session },
  );
  await recomputeRatingSummary(booking.listingId, session);
  await User.updateOne(
    { _id: booking.hostId },
    { $unset: { 'hostStats.lastComputedAt': 1 } },
    { session },
  );
  const notifications = await Notification.create(
    unpublished.flatMap((review) => [
      {
        userId: review.authorId,
        type: 'review_published',
        title: 'Your review is published',
        body: 'Your review is now visible on the public profile and, for a stay review, the listing.',
        link:
          review.direction === 'guest_to_listing'
            ? `/rooms/${review.listingId}#reviews`
            : `/users/${review.subjectUserId}`,
      },
      {
        userId: review.subjectUserId,
        type: 'review_received',
        title: 'You received a review',
        body: 'A review from your completed stay is now published.',
        link:
          review.direction === 'guest_to_listing'
            ? '/hosting/reviews'
            : `/users/${review.subjectUserId}`,
      },
    ]),
    { session, ordered: true },
  );
  return notifications.map((notification) => notification.toObject());
}

export async function deliverReviewNotifications(notifications, context = {}) {
  for (const notification of notifications) await deliverNotification(notification, context);
}

// Reads and the hourly job share publication, so correctness survives sleeping hosting.
export async function reconcileReviewWindows(filter = {}, context) {
  const pending = await Review.find({ ...filter, publishedAt: null })
    .select('bookingId')
    .lean();
  const ids = [...new Set(pending.map((review) => String(review.bookingId)))];
  if (!ids.length) return;
  const bookings = await Booking.find({
    _id: trusted({ $in: ids }),
    status: 'completed',
    reviewWindowClosesAt: trusted({ $lte: now() }),
  })
    .select('_id')
    .lean();
  for (const { _id } of bookings) {
    const notifications = await mongoose.connection.transaction(async (session) => {
      // A shared booking write serializes simultaneous submissions and job/read publication.
      const booking = await Booking.findOneAndUpdate(
        { _id, status: 'completed', reviewWindowClosesAt: trusted({ $lte: now() }) },
        { $inc: { revision: 1 } },
        { session, returnDocument: 'after' },
      ).lean();
      return booking ? publishBookingReviews(booking, session) : [];
    });
    await deliverReviewNotifications(notifications, context);
  }
}

export async function sendReviewReminders(context) {
  const instant = now();
  const day = 86400000;
  const eligible = {
    status: 'completed',
    reviewWindowClosesAt: trusted({ $gt: instant }),
    'bookedTerms.scheduledCheckOutAt': trusted({ $lte: new Date(instant.getTime() - day) }),
  };
  const candidates = Booking.find(eligible)
    .select('guestId hostId bookedTerms.scheduledCheckOutAt +reviewRemindersSent')
    .lean()
    .cursor();
  for await (const booking of candidates) {
    const milestone = instant - booking.bookedTerms.scheduledCheckOutAt >= 10 * day ? 10 : 1;
    for (const role of ['guest', 'host']) {
      const key = role + '-' + milestone;
      if (booking.reviewRemindersSent?.includes(key)) continue;
      const userId = booking[role + 'Id'];
      const reminder = await mongoose.connection.transaction(async (session) => {
        const claim = await Booking.updateOne(
          { _id: booking._id, ...eligible, reviewRemindersSent: trusted({ $ne: key }) },
          { $addToSet: { reviewRemindersSent: key } },
          { session },
        );
        if (
          !claim.modifiedCount ||
          (await Review.exists({ bookingId: booking._id, authorId: userId }).session(session))
        )
          return;
        if (!(await User.exists({ _id: userId, status: 'active' }).session(session))) return;
        const [record] = await Notification.create(
          [
            {
              userId,
              type: 'review_reminder',
              title: milestone === 1 ? 'How was your stay?' : 'Your review window closes soon',
              body:
                role === 'guest'
                  ? 'Share your experience of this stay before the 14-day review window closes.'
                  : 'Review your guest before the 14-day review window closes.',
              link:
                role === 'guest'
                  ? '/trips/' + booking._id + '/review'
                  : '/hosting/reviews/' + booking._id,
            },
          ],
          { session },
        );
        return record.toObject();
      });
      if (reminder) await deliverReviewNotifications([reminder], context);
    }
  }
}
