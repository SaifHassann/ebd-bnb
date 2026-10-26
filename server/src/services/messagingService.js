import mongoose from 'mongoose';
import { Conversation, Message, Notification } from '../models/BookingCommunication.js';
import { User } from '../models/User.js';
import {
  participantConversation,
  contactAllowed,
  messageDto,
  inquiryConversation,
} from './conversationService.js';
import { persistNotification, deliverNotification, notifyUnread } from './notificationService.js';
import { maskContact } from '../utils/masking.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
const trusted = mongoose.trusted;

export function hasOpenSocket(userId, context = {}) {
  return Boolean(context.io?.sockets?.adapter?.rooms?.get('user:' + userId)?.size);
}
export async function persistTextMessage(conversation, body, sender, context, session) {
  if (body.length > 2000)
    throw new AppError(
      400,
      'MESSAGE_TOO_LONG',
      'This message exceeds 2,000 characters after contact masking. Please shorten it.',
    );
  const isGuest = String(sender._id) === String(conversation.guestId);
  const recipientId = isGuest ? conversation.hostId : conversation.guestId;
  const side = isGuest ? 'host' : 'guest';
  const [message] = await Message.create(
    [{ conversationId: conversation._id, senderId: sender._id, kind: 'text', body }],
    { session },
  );
  await Conversation.updateOne(
    { _id: conversation._id },
    {
      $set: { lastMessageAt: now(), lastMessagePreview: body },
      $inc: { ['unread.' + side]: 1 },
    },
    { session },
  );
  const notification = await persistNotification(
    {
      userId: recipientId,
      conversationId: conversation._id,
      type: 'new_message',
      title: 'New message from ' + sender.firstName,
      body,
      link: (isGuest ? '/hosting/inbox/' : '/inbox/') + conversation._id,
    },
    session,
  );
  let email = false;
  if (!hasOpenSocket(recipientId, context)) {
    const recipient = await User.findById(recipientId)
      .select('notificationPrefs.messages')
      .session(session)
      .lean();
    if (recipient?.notificationPrefs?.messages !== false) {
      const field = 'lastMessageEmailAt.' + side;
      const claim = await Conversation.updateOne(
        {
          _id: conversation._id,
          $or: [
            { [field]: null },
            { [field]: trusted({ $lte: new Date(now().getTime() - 15 * 60000) }) },
          ],
        },
        { $set: { [field]: now() } },
        { session },
      );
      email = claim.modifiedCount === 1;
    }
  }
  return {
    message: messageDto(message.toObject()),
    notification,
    email,
    participants: [conversation.guestId, conversation.hostId],
  };
}
export async function deliverMessage(outcome, context = {}) {
  try {
    context.io
      ?.to(outcome.participants.map((id) => 'user:' + id))
      .emit('message:new', outcome.message);
  } catch {
    context.logger?.error(
      { code: 'MESSAGE_DELIVERY_FAILED' },
      'Message delivery failed after commit',
    );
  }
  for (const id of outcome.participants) notifyUnread(id, context);
  await deliverNotification(outcome.notification, context, { email: outcome.email });
}
export async function sendMessage(id, input, user, context) {
  const outcome = await mongoose.connection.transaction(async (session) => {
    const conversation = await participantConversation(id, user, session);
    const body = (await contactAllowed(conversation, session))
      ? input.body
      : maskContact(input.body);
    return persistTextMessage(conversation, body, user, context, session);
  });
  await deliverMessage(outcome, context);
  return outcome.message;
}
export async function createConversation(input, user, context) {
  const work = () =>
    mongoose.connection.transaction(async (session) => {
      const conversation = await inquiryConversation(input.listingId, user, session);
      const body = (await contactAllowed(conversation, session))
        ? input.message
        : maskContact(input.message);
      return persistTextMessage(conversation, body, user, context, session);
    });
  let outcome;
  try {
    outcome = await work();
  } catch (error) {
    // Concurrent first inquiries can both reach the unique relationship index.
    if (error.code !== 11000) throw error;
    outcome = await work();
  }
  await deliverMessage(outcome, context);
  return { _id: outcome.message.conversationId, message: outcome.message };
}
export async function readConversation(id, user, context) {
  const result = await mongoose.connection.transaction(async (session) => {
    const conversation = await participantConversation(id, user, session);
    const side = String(conversation.guestId) === String(user._id) ? 'guest' : 'host';
    await Conversation.updateOne({ _id: id }, { $set: { ['unread.' + side]: 0 } }, { session });
    const messages = await Message.updateMany(
      {
        conversationId: id,
        kind: 'text',
        senderId: trusted({ $ne: user._id }),
        readAt: null,
      },
      { $set: { readAt: now() } },
      { session },
    );
    const notifications = await Notification.updateMany(
      {
        userId: user._id,
        conversationId: id,
        type: 'new_message',
        readAt: null,
      },
      { $set: { readAt: now() } },
      { session },
    );
    return {
      changed: Boolean(
        conversation.unread?.[side] || messages.modifiedCount || notifications.modifiedCount,
      ),
      participants: [conversation.guestId, conversation.hostId],
      readAt: now(),
    };
  });
  if (result.changed) {
    try {
      context.io?.to(result.participants.map((uid) => 'user:' + uid)).emit('conversation:read', {
        conversationId: id,
        readerId: String(user._id),
        readAt: result.readAt,
      });
    } catch {
      context.logger?.error({ code: 'READ_DELIVERY_FAILED' }, 'Read receipt delivery failed');
    }
    notifyUnread(user._id, context);
  }
  return { conversationId: id, readAt: result.readAt };
}
