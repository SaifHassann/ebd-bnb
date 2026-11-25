import mongoose from 'mongoose';
import { Conversation, Message } from '../models/BookingCommunication.js';
import { Listing } from '../models/Listing.js';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { bookingDto } from './bookingReadService.js';
import { reconcileBookings } from './bookingLifecycleService.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
const trusted = mongoose.trusted;

export async function participantConversation(id, user, session = null) {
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
export const relationshipFilter = (conversation) => ({
  listingId: conversation.listingId,
  guestId: conversation.guestId,
  hostId: conversation.hostId,
});
export async function contactAllowed(conversation, session = null) {
  return Boolean(
    await Booking.exists({
      ...relationshipFilter(conversation),
      status: trusted({ $in: ['confirmed', 'completed'] }),
    }).session(session),
  );
}
export function messageDto(message) {
  return {
    _id: message._id,
    conversationId: message.conversationId,
    senderId: message.senderId,
    kind: message.kind,
    body: message.hiddenAt ? 'This message was hidden by moderation.' : message.body,
    createdAt: message.createdAt,
    readAt: message.readAt,
  };
}
export async function messages(id, query, user) {
  await participantConversation(id, user);
  const rows = await Message.find({
    conversationId: id,
    ...(query.before ? { _id: trusted({ $lt: query.before }) } : {}),
  })
    .sort({ _id: -1 })
    .limit(query.limit + 1)
    .lean();
  const data = rows.slice(0, query.limit).reverse().map(messageDto);
  return {
    data,
    nextCursor: rows.length > query.limit ? data[0]._id : null,
    limit: query.limit,
    conversationId: id,
  };
}
export async function activeBooking(conversation, session = null) {
  const rows = await Booking.find(relationshipFilter(conversation))
    .sort({ createdAt: -1, _id: -1 })
    .session(session)
    .lean();
  const active = rows.filter(
    (row) =>
      ['confirmed', 'pending_payment', 'requested'].includes(row.status) &&
      row.bookedTerms.scheduledCheckOutAt > now(),
  );
  active.sort((a, b) => a.checkIn.localeCompare(b.checkIn) || b.createdAt - a.createdAt);
  return active[0] ?? rows[0] ?? null;
}
async function conversationDto(conversation, user, detail = false) {
  const isGuest = String(conversation.guestId) === String(user._id);
  const [listing, people, booking, unmasked, latest] = await Promise.all([
    Listing.findById(conversation.listingId).select('title photos status deletedAt').lean(),
    User.find({ _id: trusted({ $in: [conversation.guestId, conversation.hostId] }) })
      .select('firstName lastName avatar.url bio homeCity languages emailVerifiedAt createdAt')
      .lean(),
    activeBooking(conversation),
    contactAllowed(conversation),
    Message.findOne({ conversationId: conversation._id })
      .sort({ _id: -1 })
      .select('body hiddenAt')
      .lean(),
  ]);
  const person = (id) => people.find((p) => String(p._id) === String(id));
  return {
    _id: conversation._id,
    listingId: conversation.listingId,
    viewerRole: isGuest ? 'guest' : 'host',
    participant: person(isGuest ? conversation.hostId : conversation.guestId),
    listing: {
      title: booking?.bookedTerms.title ?? listing?.title ?? 'Previous listing',
      photo: booking?.bookedTerms.photos[0] ?? listing?.photos?.[0]?.url,
      available: listing?.status === 'listed' && !listing.deletedAt,
    },
    lastMessageAt: conversation.lastMessageAt,
    lastMessagePreview: latest?.hiddenAt
      ? 'This message was hidden by moderation.'
      : conversation.lastMessagePreview,
    unread: conversation.unread?.[isGuest ? 'guest' : 'host'] ?? 0,
    contactAllowed: unmasked,
    ...(detail
      ? { booking: booking ? bookingDto(booking, user) : null, guest: person(conversation.guestId) }
      : {}),
  };
}
export async function listConversations(query, user, context) {
  const participant =
    query.role === 'all'
      ? { $or: [{ guestId: user._id }, { hostId: user._id }] }
      : { [query.role === 'host' ? 'hostId' : 'guestId']: user._id };
  await reconcileBookings(participant, context);
  const [rows, total] = await Promise.all([
    Conversation.find(participant)
      .sort({ lastMessageAt: -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Conversation.countDocuments(participant),
  ]);
  return {
    data: await Promise.all(rows.map((row) => conversationDto(row, user))),
    page: query.page,
    limit: query.limit,
    total,
  };
}
export async function getConversation(id, user, context) {
  const conversation = await participantConversation(id, user);
  await reconcileBookings(relationshipFilter(conversation), context);
  return conversationDto(conversation, user, true);
}
export async function inquiryConversation(listingId, user, session) {
  const listing = await Listing.findOne({ _id: listingId, status: 'listed', deletedAt: null })
    .session(session)
    .lean();
  if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  if (String(listing.hostId) === String(user._id))
    throw new AppError(403, 'SELF_CONVERSATION', 'You cannot contact yourself');
  if (!(await User.exists({ _id: listing.hostId, status: 'active' }).session(session)))
    throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  return Conversation.findOneAndUpdate(
    { listingId, guestId: user._id },
    { $setOnInsert: { hostId: listing.hostId } },
    { upsert: true, returnDocument: 'after', session },
  ).lean();
}
