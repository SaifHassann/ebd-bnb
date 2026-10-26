import mongoose from 'mongoose';
import { Listing } from '../models/Listing.js';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { Review } from '../models/Review.js';
import { Report } from '../models/Report.js';
import { Message } from '../models/BookingCommunication.js';
import { participantConversation } from './conversationService.js';
export { messages } from './conversationService.js';
export { sendMessage } from './messagingService.js';
export { notifications, unreadCount, readNotifications } from './notificationService.js';
import { assertOwner } from './listingWriteService.js';
import { requireParticipant, bookingDto } from './bookingReadService.js';
import { reconcileBookings } from './bookingLifecycleService.js';
import { pageOf, findAdminUser } from './adminReadService.js';
import { recordAudit } from './auditService.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
import { reconcileReviewWindows } from './reviewLifecycleService.js';
const trusted = mongoose.trusted;
export async function guidebook(id, user) {
  const listing = await Listing.findOne({ _id: id, deletedAt: null })
    .select('hostId title +guidebook')
    .lean();
  assertOwner(listing, user);
  return { listingId: id, title: listing.title, guidebook: listing.guidebook ?? {} };
}
export async function saveGuidebook(id, input, user) {
  return mongoose.connection.transaction(async (session) => {
    const listing = await Listing.findOne({ _id: id, deletedAt: null })
      .select('hostId title +guidebook')
      .session(session);
    assertOwner(listing, user);
    listing.guidebook = input;
    await listing.save({ session });
    if (String(user._id) !== String(listing.hostId))
      await recordAudit(
        user._id,
        'listing.guidebook',
        'listing',
        id,
        'Admin guidebook correction',
        {},
        { updated: true },
        session,
      );
    return { listingId: id, title: listing.title, guidebook: listing.guidebook.toObject() };
  });
}
export async function guestReviews(id, query, user, context) {
  const booking = await requireParticipant(id, user);
  if (String(booking.hostId) !== String(user._id))
    throw new AppError(403, 'FORBIDDEN', 'Only this host can inspect the request review card');
  await reconcileReviewWindows({ subjectUserId: booking.guestId }, context);
  const filter = {
    subjectUserId: booking.guestId,
    direction: 'host_to_guest',
    publishedAt: trusted({ $lte: now() }),
    hiddenAt: null,
  };
  const result = await pageOf(
    Review,
    filter,
    query,
    'authorId ratings.overall comment publishedAt',
  );
  const all = await Review.find(filter).select('ratings.overall').lean();
  const authors = await User.find({ _id: trusted({ $in: result.data.map((r) => r.authorId) }) })
    .select('firstName')
    .lean();
  return {
    ...result,
    average: all.length ? all.reduce((s, r) => s + r.ratings.overall, 0) / all.length : null,
    data: result.data.map((r) => ({
      ...r,
      authorName:
        authors.find((u) => String(u._id) === String(r.authorId))?.firstName ?? 'Former host',
    })),
  };
}
export async function submitReport(input, user, context) {
  let booking;
  if (input.bookingId) {
    booking = await requireParticipant(input.bookingId, user);
    if (![booking.guestId, booking.hostId].some((id) => String(id) === String(user._id)))
      throw new AppError(403, 'FORBIDDEN', 'Support context must be your own booking');
    const related =
      input.targetType === 'listing'
        ? String(booking.listingId) === input.targetId
        : input.targetType === 'user' &&
          [booking.guestId, booking.hostId].some((id) => String(id) === input.targetId);
    if (!related && input.targetType !== 'message')
      throw new AppError(400, 'INVALID_REPORT_CONTEXT', 'The target must belong to this booking');
  }
  if (input.targetType === 'message') {
    const message = await Message.findById(input.targetId).lean();
    if (!message) throw new AppError(404, 'MESSAGE_NOT_FOUND', 'Message not found');
    const conversation = await participantConversation(message.conversationId, user);
    if (
      booking &&
      (String(booking.listingId) !== String(conversation.listingId) ||
        String(booking.guestId) !== String(conversation.guestId))
    )
      throw new AppError(400, 'INVALID_REPORT_CONTEXT', 'The message must belong to this booking');
  } else if (input.targetType === 'review') {
    await reconcileReviewWindows({ _id: input.targetId }, context);
    if (
      !(await Review.exists({
        _id: input.targetId,
        publishedAt: trusted({ $lte: now() }),
        hiddenAt: null,
      }))
    )
      throw new AppError(404, 'REVIEW_NOT_FOUND', 'Published review not found');
  } else {
    const Model = input.targetType === 'listing' ? Listing : User;
    const filter = {
      _id: input.targetId,
      ...(input.targetType === 'listing'
        ? booking
          ? {}
          : { deletedAt: null, status: 'listed' }
        : { status: trusted({ $ne: 'deleted' }) }),
    };
    if (!(await Model.exists(filter)))
      throw new AppError(404, 'TARGET_NOT_FOUND', 'Report target not found');
  }
  const report = await Report.create({ ...input, reporterId: user._id });
  return { _id: report._id, status: report.status, createdAt: report.createdAt };
}
export async function adminUserBookings(id, query, actor, context) {
  await findAdminUser(id);
  const filter = { [query.role === 'host' ? 'hostId' : 'guestId']: id };
  await reconcileBookings(filter, context);
  const result = await pageOf(Booking, filter, query);
  return { ...result, data: result.data.map((b) => bookingDto(b, actor)) };
}
