import mongoose from 'mongoose';
import { createHash } from 'node:crypto';
import { substituteQuickReply, addDays, zonedDateTimeToUtc } from '@ebd/shared';
import { QuickReply, ScheduledMessage } from '../models/HostMessaging.js';
import { Booking } from '../models/Booking.js';
import { Conversation } from '../models/BookingCommunication.js';
import { User } from '../models/User.js';
import { getConversation } from './conversationService.js';
import { persistTextMessage, deliverMessage } from './messagingService.js';
import { pageOf } from './adminReadService.js';
import { AppError } from '../utils/AppError.js';
import { maskContact } from '../utils/masking.js';
import { now } from '../utils/clock.js';
const trusted = mongoose.trusted;
const replyDto = (reply) => ({
  _id: reply._id,
  name: reply.name,
  body: reply.body,
  updatedAt: reply.updatedAt,
});
async function ownedReply(id, user, session = null) {
  const reply = await QuickReply.findById(id).session(session).lean();
  if (!reply) throw new AppError(404, 'QUICK_REPLY_NOT_FOUND', 'Quick reply not found');
  if (String(reply.hostId) !== String(user._id))
    throw new AppError(403, 'FORBIDDEN', 'This quick reply belongs to another host');
  return reply;
}
export async function listQuickReplies(query, user) {
  const result = await pageOf(QuickReply, { hostId: user._id }, query);
  return { ...result, data: result.data.map(replyDto) };
}
export async function createQuickReply(input, user) {
  return replyDto(await QuickReply.create({ ...input, hostId: user._id }));
}
export async function updateQuickReply(id, input, user) {
  await ownedReply(id, user);
  const reply = await QuickReply.findOneAndUpdate(
    { _id: id, hostId: user._id },
    { $set: input },
    { returnDocument: 'after' },
  ).lean();
  if (!reply) throw new AppError(404, 'QUICK_REPLY_NOT_FOUND', 'Quick reply not found');
  return replyDto(reply);
}
export async function deleteQuickReply(id, user) {
  await ownedReply(id, user);
  await QuickReply.deleteOne({ _id: id, hostId: user._id });
}
function rendered(reply, guest, booking, title) {
  const body = substituteQuickReply(reply.body, {
    guestFirstName: guest?.firstName ?? 'guest',
    checkIn: booking
      ? new Intl.DateTimeFormat('en-GB', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(booking.checkIn + 'T00:00:00Z'))
      : 'your arrival date',
    listingTitle: booking?.bookedTerms.title ?? title,
  });
  if (body.length > 2000)
    throw new AppError(
      400,
      'MESSAGE_TOO_LONG',
      'This reply exceeds 2,000 characters after substitution. Shorten the template.',
    );
  return body;
}
export async function previewQuickReply(id, input, user, context) {
  const reply = await ownedReply(id, user);
  const summary = await getConversation(input.conversationId, user, context);
  if (summary.viewerRole !== 'host')
    throw new AppError(403, 'FORBIDDEN', 'Use quick replies only for your hosting conversations');
  const body = rendered(reply, summary.guest, summary.booking, summary.listing.title);
  return { body: summary.contactAllowed ? body : maskContact(body), name: reply.name };
}
async function schedulePreview(input, user, session = null) {
  const reply = await ownedReply(input.quickReplyId, user, session);
  const booking = await Booking.findById(input.bookingId).session(session).lean();
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (String(booking.hostId) !== String(user._id))
    throw new AppError(403, 'FORBIDDEN', 'Schedule only for your own reservations');
  if (booking.status !== 'confirmed' || booking.bookedTerms.scheduledCheckInAt <= now())
    throw new AppError(
      409,
      'SCHEDULE_INELIGIBLE',
      'Only upcoming confirmed reservations can receive scheduled messages',
    );
  const guest = await User.findOne({
    _id: booking.guestId,
    status: 'active',
    emailVerifiedAt: trusted({ $ne: null }),
  })
    .select('firstName')
    .session(session)
    .lean();
  if (!guest)
    throw new AppError(409, 'SCHEDULE_INELIGIBLE', 'The guest must be active and verified');
  const scheduledFor = zonedDateTimeToUtc(
    addDays(booking.checkIn, -input.daysBefore),
    booking.bookedTerms.checkInFrom,
    booking.bookedTerms.timezone,
  );
  if (scheduledFor <= now())
    throw new AppError(409, 'SCHEDULE_IN_PAST', 'Choose a send time in the future');
  const body = rendered(reply, guest, booking);
  const previewVersion = createHash('sha256')
    .update(
      JSON.stringify([
        String(booking._id),
        String(reply._id),
        reply.name,
        body,
        scheduledFor.toISOString(),
      ]),
    )
    .digest('hex');
  const conversation = await Conversation.findOne({
    listingId: booking.listingId,
    guestId: booking.guestId,
    hostId: user._id,
  })
    .session(session)
    .lean();
  if (!conversation)
    throw new AppError(409, 'CONVERSATION_REQUIRED', 'The reservation conversation is unavailable');
  return {
    body,
    name: reply.name,
    scheduledFor,
    previewVersion,
    bookingCode: booking.code,
    listingTitle: booking.bookedTerms.title,
    guestFirstName: guest.firstName,
    conversationId: conversation._id,
  };
}
export function previewScheduledMessage(input, user) {
  return schedulePreview(input, user);
}
export async function createScheduledMessage(input, user) {
  try {
    return await mongoose.connection.transaction(async (session) => {
      // Serialize against cancellation and arrival completion before storing private content.
      await Booking.updateOne({ _id: input.bookingId }, { $inc: { revision: 1 } }, { session });
      const preview = await schedulePreview(input, user, session);
      if (input.previewVersion !== preview.previewVersion)
        throw new AppError(
          409,
          'SCHEDULE_PREVIEW_CHANGED',
          'The reply or reservation changed. Preview it again before scheduling.',
        );
      const [row] = await ScheduledMessage.create(
        [
          {
            hostId: user._id,
            bookingId: input.bookingId,
            quickReplyId: input.quickReplyId,
            daysBefore: input.daysBefore,
            body: preview.body,
            name: preview.name,
            scheduledFor: preview.scheduledFor,
            conversationId: preview.conversationId,
            occurrenceKey:
              input.bookingId + ':' + input.quickReplyId + ':' + preview.scheduledFor.toISOString(),
          },
        ],
        { session },
      );
      return scheduledDto(row.toObject(), {
        code: preview.bookingCode,
        bookedTerms: { title: preview.listingTitle },
      });
    });
  } catch (error) {
    if (error.code === 11000)
      throw new AppError(
        409,
        'SCHEDULE_EXISTS',
        'This reply already has a scheduled occurrence for that reservation and time',
      );
    throw error;
  }
}
function scheduledDto(row, booking) {
  return {
    _id: row._id,
    bookingId: row.bookingId,
    conversationId: row.conversationId,
    name: row.name,
    body: row.body,
    daysBefore: row.daysBefore,
    scheduledFor: row.scheduledFor,
    status: row.status,
    sentAt: row.sentAt,
    cancelledAt: row.cancelledAt,
    suppressedAt: row.suppressedAt,
    bookingCode: booking?.code,
    listingTitle: booking?.bookedTerms.title,
  };
}
export async function listScheduledMessages(query, user, context) {
  await runScheduledMessages(context, { hostId: user._id });
  const filter = {
    hostId: user._id,
    status: query.tab === 'upcoming' ? 'pending' : trusted({ $ne: 'pending' }),
  };
  const [rows, total] = await Promise.all([
    ScheduledMessage.find(filter)
      .sort({ scheduledFor: query.tab === 'upcoming' ? 1 : -1, _id: 1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    ScheduledMessage.countDocuments(filter),
  ]);
  const bookings = await Booking.find({ _id: trusted({ $in: rows.map((r) => r.bookingId) }) })
    .select('code bookedTerms.title')
    .lean();
  return {
    data: rows.map((r) =>
      scheduledDto(
        r,
        bookings.find((b) => String(b._id) === String(r.bookingId)),
      ),
    ),
    page: query.page,
    limit: query.limit,
    total,
  };
}
export async function cancelScheduledMessage(id, user) {
  const row = await ScheduledMessage.findById(id).lean();
  if (!row) throw new AppError(404, 'SCHEDULE_NOT_FOUND', 'Scheduled message not found');
  if (String(row.hostId) !== String(user._id))
    throw new AppError(403, 'FORBIDDEN', 'This message belongs to another host');
  const result = await ScheduledMessage.updateOne(
    { _id: id, hostId: user._id, status: 'pending' },
    { $set: { status: 'cancelled', cancelledAt: now() } },
  );
  if (!result.modifiedCount)
    throw new AppError(409, 'SCHEDULE_NOT_PENDING', 'This message is no longer scheduled');
}
export async function runScheduledMessages(context = {}, filter = {}) {
  const rows = await ScheduledMessage.find({ ...filter, status: 'pending' })
    .select('_id')
    .lean();
  for (const { _id } of rows) {
    const outcome = await mongoose.connection.transaction(async (session) => {
      const row = await ScheduledMessage.findOne({ _id, status: 'pending' }).session(session);
      if (!row) return null;
      const booking = await Booking.findOneAndUpdate(
        { _id: row.bookingId },
        { $inc: { revision: 1 } },
        { session, returnDocument: 'after' },
      ).lean();
      const people = booking
        ? await User.find({
            _id: trusted({ $in: [booking.guestId, booking.hostId] }),
            status: 'active',
            emailVerifiedAt: trusted({ $ne: null }),
          })
            .select('firstName roles')
            .session(session)
            .lean()
        : [];
      const host = people.find((p) => String(p._id) === String(row.hostId));
      const conversation = await Conversation.findById(row.conversationId).session(session).lean();
      const eligible =
        booking?.status === 'confirmed' &&
        booking.bookedTerms.scheduledCheckOutAt > now() &&
        String(booking.hostId) === String(row.hostId) &&
        people.length === 2 &&
        host?.roles.includes('host') &&
        conversation &&
        String(conversation.guestId) === String(booking.guestId) &&
        String(conversation.hostId) === String(row.hostId) &&
        String(conversation.listingId) === String(booking.listingId);
      if (!eligible) {
        row.status = 'suppressed';
        row.suppressedAt = now();
        await row.save({ session });
        return null;
      }
      if (row.scheduledFor > now()) return null;
      const sent = await persistTextMessage(conversation, row.body, host, context, session);
      row.status = 'sent';
      row.sentAt = now();
      row.messageId = sent.message._id;
      await row.save({ session });
      return sent;
    });
    if (outcome) await deliverMessage(outcome, context);
  }
}
