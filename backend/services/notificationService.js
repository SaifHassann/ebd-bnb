import mongoose from 'mongoose';
import { Conversation, Notification } from '../models/BookingCommunication.js';
import { User } from '../models/User.js';
import { pageOf } from './adminReadService.js';
import { sendEmail } from './emailService.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
const trusted = mongoose.trusted;

export async function persistNotification(input, session = null) {
  const [notification] = await Notification.create([input], { session });
  return notification.toObject();
}
export function notifyUnread(userId, context = {}) {
  try {
    // Refetch, rather than applying deltas: events may arrive late or out of order across tabs.
    context.io?.to('user:' + userId).emit('unread:counts', { refresh: true });
  } catch {
    context.logger?.error({ code: 'UNREAD_DELIVERY_FAILED' }, 'Unread refresh delivery failed');
  }
}
export function emitNotification(notification, context = {}) {
  try {
    context.io?.to('user:' + notification.userId).emit('notification:new', notification);
  } catch {
    context.logger?.error({ code: 'NOTIFICATION_DELIVERY_FAILED' }, 'Notification delivery failed');
  }
  notifyUnread(notification.userId, context);
}
export async function deliverNotification(notification, context = {}, { email = true } = {}) {
  emitNotification(notification, context);
  if (!email || !context.email) return;
  try {
    const user = await User.findOne({
      _id: notification.userId,
      status: trusted({ $ne: 'deleted' }),
    })
      .select('email notificationPrefs')
      .lean();
    const category = notification.type.startsWith('review_')
      ? 'reviews'
      : notification.type.startsWith('booking_') || notification.type === 'payment_failed'
        ? 'booking'
        : notification.type === 'new_message'
          ? 'messages'
          : null;
    if (user && (!category || user.notificationPrefs?.[category] !== false))
      await sendEmail(context, user.email, {
        type: notification.type,
        subject: notification.title,
        message: notification.body,
        link: context.env.APP_URL + notification.link,
        action: 'View update',
      });
  } catch {
    context.logger?.error(
      { code: 'NOTIFICATION_EMAIL_FAILED' },
      'Notification email failed after commit',
    );
  }
}
export function notifications(query, user) {
  return pageOf(
    Notification,
    { userId: user._id },
    query,
    '_id type title body link status readAt createdAt',
  );
}
export async function unreadCount(user) {
  const [count, conversations] = await Promise.all([
    Notification.countDocuments({ userId: user._id, readAt: null }),
    Conversation.find({ $or: [{ guestId: user._id }, { hostId: user._id }] })
      .select('guestId unread')
      .lean(),
  ]);
  const messages = conversations.reduce(
    (total, row) =>
      total + (row.unread?.[String(row.guestId) === String(user._id) ? 'guest' : 'host'] ?? 0),
    0,
  );
  return { count, messages, total: count + messages };
}
export async function readNotifications(input, user, context) {
  if (!input.all) {
    const ids = [...new Set(input.ids.map((id) => id.toLowerCase()))];
    const owned = await Notification.countDocuments({
      userId: user._id,
      _id: trusted({ $in: ids }),
    });
    // Ownership is immutable. Check the entire batch before making any change.
    if (owned !== ids.length)
      throw new AppError(404, 'NOTIFICATION_NOT_FOUND', 'Notification not found');
  }
  const result = await Notification.updateMany(
    { userId: user._id, readAt: null, ...(input.all ? {} : { _id: trusted({ $in: input.ids }) }) },
    { $set: { readAt: now() } },
  );
  if (result.modifiedCount) notifyUnread(user._id, context);
  return { updated: result.modifiedCount };
}
export async function notificationPreferences(user) {
  const record = await User.findById(user._id).select('notificationPrefs').lean();
  return Object.fromEntries(
    ['booking', 'messages', 'reviews'].map((key) => [
      key,
      record.notificationPrefs?.[key] !== false,
    ]),
  );
}
export async function saveNotificationPreferences(input, user, context) {
  await User.updateOne({ _id: user._id }, { $set: { notificationPrefs: input } });
  notifyUnread(user._id, context);
  return input;
}
