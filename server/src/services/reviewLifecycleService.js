import mongoose from 'mongoose';
import { REVIEW_CATEGORIES } from '@ebd/shared';
import { Review } from '../models/Review.js';
import { Booking } from '../models/Booking.js';
import { Listing } from '../models/Listing.js';
import { User } from '../models/User.js';
import { Notification } from '../models/BookingCommunication.js';
import { now } from '../utils/clock.js';
import { sendEmail } from './emailService.js';
const trusted = mongoose.trusted;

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
  const average = (key) =>
    reviews.length
      ? reviews.reduce((sum, review) => sum + review.ratings[key], 0) / reviews.length
      : 0;
  const summary = {
    avg: average('overall'),
    count: reviews.length,
    categories: Object.fromEntries(REVIEW_CATEGORIES.map(([key]) => [key, average(key)])),
  };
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
  for (const notification of notifications) {
    try {
      context.io?.to(`user:${notification.userId}`).emit('notification:new', notification);
    } catch {
      context.logger?.error(
        { code: 'REVIEW_SOCKET_FAILED' },
        'Review notification delivery failed',
      );
    }
    if (!context.email) continue;
    try {
      const user = await User.findById(notification.userId)
        .select('email notificationPrefs.reviews')
        .lean();
      if (user && user.notificationPrefs?.reviews !== false)
        await sendEmail(context, user.email, {
          subject: notification.title,
          message: notification.body,
          link: `${context.env.APP_URL}${notification.link}`,
          action: 'Read review',
        });
    } catch {
      context.logger?.error(
        { code: 'REVIEW_EMAIL_FAILED' },
        'Review email delivery failed after commit',
      );
    }
  }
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
