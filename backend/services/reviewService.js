import mongoose from 'mongoose';
import { guestReviewSchema, hostReviewSchema } from '@ebd/shared';
import { Booking } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
import { requireParticipant } from './bookingReadService.js';
import { reconcileBooking, reconcileBookings } from './bookingLifecycleService.js';
import { publicDocument } from './listingService.js';
import { pageOf } from './adminReadService.js';
import {
  reconcileReviewWindows,
  publishBookingReviews,
  deliverReviewNotifications,
} from './reviewLifecycleService.js';
const trusted = mongoose.trusted;
const visible = () => ({ publishedAt: trusted({ $lte: now() }), hiddenAt: null });

function directionFor(booking, user) {
  if (String(booking.guestId) === String(user._id)) return 'guest_to_listing';
  if (String(booking.hostId) === String(user._id)) return 'host_to_guest';
  throw new AppError(403, 'FORBIDDEN', 'Only the guest and host can review this stay');
}
export async function reviewDtos(rows) {
  const authors = await User.find({ _id: trusted({ $in: rows.map((review) => review.authorId) }) })
    .select('firstName lastName avatar.url status')
    .lean();
  return rows.map((review) => {
    const author = authors.find((user) => String(user._id) === String(review.authorId));
    return {
      _id: review._id,
      listingId: review.listingId,
      subjectUserId: review.subjectUserId,
      direction: review.direction,
      ratings: review.ratings,
      comment: review.comment,
      publishedAt: review.publishedAt,
      createdAt: review.createdAt,
      ...(review.hostResponse?.at
        ? { hostResponse: { text: review.hostResponse.text, at: review.hostResponse.at } }
        : {}),
      author:
        author && author.status !== 'deleted'
          ? {
              _id: author._id,
              firstName: author.firstName,
              lastName: author.lastName,
              avatar: author.avatar?.url ? { url: author.avatar.url } : undefined,
            }
          : { firstName: 'Former user' },
    };
  });
}
export async function bookingReviewStatus(id, user, context) {
  const initial = await requireParticipant(id, user);
  const direction = directionFor(initial, user);
  const booking = await reconcileBooking(id, context);
  await reconcileReviewWindows({ bookingId: id }, context);
  const own = await Review.findOne({ bookingId: id, authorId: user._id }).lean();
  return {
    booking: {
      _id: booking._id,
      title: booking.bookedTerms.title,
      checkIn: booking.checkIn,
      checkOut: booking.checkOut,
      listingId: booking.listingId,
      guestId: booking.guestId,
      hostId: booking.hostId,
    },
    direction,
    closesAt: booking.reviewWindowClosesAt,
    eligible: !own && booking.status === 'completed' && booking.reviewWindowClosesAt > now(),
    reason: own
      ? 'Already submitted'
      : booking.status !== 'completed'
        ? 'Reviews open after checkout when the stay is completed.'
        : booking.reviewWindowClosesAt <= now()
          ? 'The 14-day review window has closed.'
          : null,
    ownReview: own ? (await reviewDtos([own]))[0] : null,
  };
}
export async function submitReview(id, input, user, context) {
  const initial = await requireParticipant(id, user);
  const direction = directionFor(initial, user);
  const parsed = (
    direction === 'guest_to_listing' ? guestReviewSchema : hostReviewSchema
  ).safeParse(input);
  if (!parsed.success)
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Please complete the ratings for your review',
      parsed.error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
    );
  await reconcileBooking(id, context);
  const outcome = await mongoose.connection.transaction(async (session) => {
    const booking = await Booking.findOneAndUpdate(
      { _id: id },
      { $inc: { revision: 1 } },
      { session, returnDocument: 'after' },
    ).lean();
    directionFor(booking, user);
    if (await Review.exists({ bookingId: id, direction }).session(session))
      throw new AppError(409, 'REVIEW_EXISTS', 'You have already reviewed this stay');
    if (booking.status !== 'completed')
      throw new AppError(403, 'REVIEW_NOT_ELIGIBLE', 'Reviews open after the stay is completed');
    if (!booking.reviewWindowClosesAt || booking.reviewWindowClosesAt <= now())
      throw new AppError(403, 'REVIEW_WINDOW_CLOSED', 'The 14-day review window has closed');
    const [review] = await Review.create(
      [
        {
          bookingId: id,
          listingId: booking.listingId,
          authorId: user._id,
          subjectUserId: direction === 'guest_to_listing' ? booking.hostId : booking.guestId,
          direction,
          ...parsed.data,
        },
      ],
      { session },
    );
    const notifications = await publishBookingReviews(booking, session);
    return { id: review._id, notifications };
  });
  await deliverReviewNotifications(outcome.notifications, context);
  return (await reviewDtos([await Review.findById(outcome.id).lean()]))[0];
}
export async function listingReviews(id, query, context) {
  await publicDocument(id, context);
  await reconcileReviewWindows({ listingId: id }, context);
  const result = await pageOf(
    Review,
    { listingId: id, direction: 'guest_to_listing', ...visible() },
    query,
  );
  return { ...result, data: await reviewDtos(result.data) };
}
export async function userReviews(id, query, context) {
  if (!(await User.exists({ _id: id, status: 'active' })))
    throw new AppError(404, 'USER_NOT_FOUND', 'Profile not found');
  await reconcileReviewWindows({ subjectUserId: id }, context);
  const result = await pageOf(Review, { subjectUserId: id, ...visible() }, query);
  return { ...result, data: await reviewDtos(result.data) };
}
export async function respondToReview(id, input, user, context) {
  await reconcileReviewWindows({ _id: id }, context);
  const review = await Review.findOne({ _id: id, ...visible() }).lean();
  if (!review) throw new AppError(404, 'REVIEW_NOT_FOUND', 'Published review not found');
  if (review.direction !== 'guest_to_listing' || String(review.subjectUserId) !== String(user._id))
    throw new AppError(403, 'FORBIDDEN', 'Only the host of this stay can respond');
  const updated = await Review.findOneAndUpdate(
    { _id: id, 'hostResponse.at': null, ...visible() },
    { $set: { hostResponse: { text: input.text, at: now() } } },
    { returnDocument: 'after', runValidators: true },
  ).lean();
  if (!updated)
    throw new AppError(409, 'RESPONSE_EXISTS', 'This review already has a host response');
  return (await reviewDtos([updated]))[0];
}
export async function hostingReviews(query, user, context) {
  await reconcileBookings({ hostId: user._id }, context);
  await reconcileReviewWindows(
    { $or: [{ subjectUserId: user._id }, { authorId: user._id }] },
    context,
  );
  if (query.tab === 'pending') {
    const written = await Review.find({ authorId: user._id, direction: 'host_to_guest' })
      .select('bookingId')
      .lean();
    const result = await pageOf(
      Booking,
      {
        hostId: user._id,
        status: 'completed',
        reviewWindowClosesAt: trusted({ $gt: now() }),
        _id: trusted({ $nin: written.map((r) => r.bookingId) }),
      },
      query,
      '_id guestId bookedTerms.title checkIn checkOut reviewWindowClosesAt',
    );
    const guests = await User.find({ _id: trusted({ $in: result.data.map((row) => row.guestId) }) })
      .select('firstName lastName avatar.url')
      .lean();
    return {
      ...result,
      data: result.data.map((row) => ({
        _id: row._id,
        title: row.bookedTerms.title,
        checkIn: row.checkIn,
        checkOut: row.checkOut,
        closesAt: row.reviewWindowClosesAt,
        guest: guests.find((guest) => String(guest._id) === String(row.guestId)),
      })),
    };
  }
  const result = await pageOf(
    Review,
    query.tab === 'written'
      ? { authorId: user._id, direction: 'host_to_guest' }
      : { subjectUserId: user._id, direction: 'guest_to_listing', ...visible() },
    query,
  );
  return { ...result, data: await reviewDtos(result.data) };
}
