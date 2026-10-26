import mongoose from 'mongoose';
import { Listing } from '../models/Listing.js';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { Review } from '../models/Review.js';
import { Report } from '../models/Report.js';
import { Conversation, Message, Notification } from '../models/BookingCommunication.js';
import { assertOwner } from './listingWriteService.js';
import { requireParticipant, bookingDto } from './bookingReadService.js';
import { reconcileBookings } from './bookingLifecycleService.js';
import { pageOf, findAdminUser } from './adminReadService.js';
import { recordAudit } from './auditService.js';
import { maskContact } from '../utils/masking.js';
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
async function participantConversation(id, user, session = null) {
  const conversation = await Conversation.findById(id).session(session).lean();
  if (!conversation) throw new AppError(404, 'CONVERSATION_NOT_FOUND', 'Conversation not found');
  if (
    ![conversation.guestId, conversation.hostId].some((value) => String(value) === String(user._id))
  )
    throw new AppError(
      403,
      'FORBIDDEN',
      'Only conversation participants may read or send messages',
    );
  return conversation;
}
export async function messages(id, query, user) {
  const conversation = await participantConversation(id, user);
  const filter = {
    conversationId: id,
    ...(query.before ? { _id: trusted({ $lt: query.before }) } : {}),
  };
  const rows = await Message.find(filter)
    .sort({ _id: -1 })
    .limit(query.limit + 1)
    .select('_id senderId kind body createdAt readAt')
    .lean();
  const hasMore = rows.length > query.limit;
  const data = rows.slice(0, query.limit);
  return {
    data: data.reverse(),
    nextCursor: hasMore ? data[0]._id : null,
    conversationId: conversation._id,
  };
}
export async function sendMessage(id, input, user, context) {
  const outcome = await mongoose.connection.transaction(async (session) => {
    const conversation = await participantConversation(id, user, session);
    const confirmed = await Booking.exists({
      listingId: conversation.listingId,
      guestId: conversation.guestId,
      status: 'confirmed',
      'bookedTerms.scheduledCheckOutAt': trusted({ $gt: now() }),
    }).session(session);
    const body = confirmed ? input.body : maskContact(input.body);
    const [message] = await Message.create(
      [{ conversationId: id, senderId: user._id, kind: 'text', body }],
      { session },
    );
    const isGuest = String(user._id) === String(conversation.guestId);
    await Conversation.updateOne(
      { _id: id },
      {
        $set: { lastMessageAt: now(), lastMessagePreview: body },
        $inc: { [`unread.${isGuest ? 'host' : 'guest'}`]: 1 },
      },
      { session },
    );
    const booking = await Booking.findOne({
      listingId: conversation.listingId,
      guestId: conversation.guestId,
    })
      .sort({ createdAt: -1, _id: -1 })
      .session(session)
      .lean();
    const [notification] = await Notification.create(
      [
        {
          userId: isGuest ? conversation.hostId : conversation.guestId,
          type: 'new_message',
          title: 'New reservation message',
          body: 'Open your reservation to read the message.',
          link: isGuest ? `/hosting/reservations?booking=${booking._id}` : `/trips/${booking._id}`,
        },
      ],
      { session },
    );
    return { message: message.toObject(), notification: notification.toObject() };
  });
  try {
    context.io
      ?.to(`user:${outcome.notification.userId}`)
      .emit('notification:new', outcome.notification);
  } catch {
    context.logger?.error(
      { code: 'MESSAGE_DELIVERY_FAILED' },
      'Message notification delivery failed',
    );
  }
  return outcome.message;
}
export async function notifications(query, user) {
  return pageOf(
    Notification,
    { userId: user._id },
    query,
    '_id type title body link status readAt createdAt',
  );
}
export async function unreadCount(user) {
  return { count: await Notification.countDocuments({ userId: user._id, readAt: null }) };
}
export async function readNotifications(input, user) {
  const result = await Notification.updateMany(
    { userId: user._id, readAt: null, ...(input.all ? {} : { _id: trusted({ $in: input.ids }) }) },
    { $set: { readAt: now() } },
  );
  return { updated: result.modifiedCount };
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
