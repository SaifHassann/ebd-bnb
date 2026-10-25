import mongoose from 'mongoose';
import { Conversation, Message, Notification } from '../models/BookingCommunication.js';
import { User } from '../models/User.js';
import { now } from '../utils/clock.js';
import { sendEmail } from './emailService.js';
import { maskContact } from '../utils/masking.js';
const titles = {
  requested: 'Booking requested',
  pending_payment: 'Payment due',
  confirmed: 'Booking confirmed',
  completed: 'Stay completed',
  declined: 'Booking declined',
  withdrawn: 'Request withdrawn',
  expired: 'Booking expired',
  cancelled_by_guest: 'Booking cancelled',
  cancelled_by_host: 'Booking cancelled',
  cancelled_by_admin: 'Booking cancelled',
};
export async function persistBookingEvent(booking, session, { message, senderId, type } = {}) {
  const conversation = await Conversation.findOneAndUpdate(
    { listingId: booking.listingId, guestId: booking.guestId },
    { $setOnInsert: { hostId: booking.hostId } },
    { upsert: true, returnDocument: 'after', session },
  );
  const title = type === 'payment_failed' ? 'Payment failed' : titles[booking.status];
  const body = `${booking.code}: ${title.toLowerCase()}.`;
  const [system] = await Message.create(
    [{ conversationId: conversation._id, kind: 'system', body }],
    { session },
  );
  if (message)
    await Message.create(
      [{ conversationId: conversation._id, senderId, kind: 'text', body: maskContact(message) }],
      { session },
    );
  await Conversation.updateOne(
    { _id: conversation._id },
    {
      $set: { lastMessageAt: now(), lastMessagePreview: message ? maskContact(message) : body },
      $inc: { 'unread.guest': 1, 'unread.host': 1 },
    },
    { session },
  );
  const notificationType =
    type ??
    {
      requested: 'booking_requested',
      confirmed: 'booking_confirmed',
      declined: 'booking_declined',
      expired: 'booking_expired',
      cancelled_by_guest: 'booking_cancelled',
      cancelled_by_host: 'booking_cancelled',
      cancelled_by_admin: 'booking_cancelled',
    }[booking.status] ??
    'booking_updated';
  const notifications = await Notification.create(
    [
      {
        userId: booking.guestId,
        type: notificationType,
        title,
        body,
        status: booking.status,
        link: `/trips/${booking._id}`,
      },
      {
        userId: booking.hostId,
        type: notificationType,
        title,
        body,
        status: booking.status,
        link: `/hosting/reservations?booking=${booking._id}`,
      },
    ],
    { session, ordered: true },
  );
  return {
    bookingId: String(booking._id),
    status: booking.status,
    notifications: notifications.map((n) => n.toObject()),
    system: system.toObject(),
  };
}
export async function deliverBookingEvent(event, context = {}) {
  if (!event) return;
  for (const notification of event.notifications) {
    try {
      context.io
        ?.to(`user:${notification.userId}`)
        .emit('booking:updated', { bookingId: event.bookingId, status: event.status });
      context.io?.to(`user:${notification.userId}`).emit('notification:new', notification);
    } catch {
      context.logger?.error({ code: 'SOCKET_DELIVERY_FAILED' }, 'Socket delivery failed');
    }
    if (context.email) {
      try {
        const user = await User.findById(notification.userId)
          .select('email notificationPrefs.booking')
          .lean();
        if (user && user.notificationPrefs?.booking !== false)
          await sendEmail(context, user.email, {
            subject: notification.title,
            message: notification.body,
            link: `${context.env.APP_URL}${notification.link}`,
            action: 'View booking',
          });
      } catch {
        context.logger?.error(
          { code: 'BOOKING_DELIVERY_FAILED' },
          'Booking email delivery failed after commit',
        );
      }
    }
  }
}
export async function bookingTransaction(work, context) {
  const outcome = await mongoose.connection.transaction(work);
  for (const event of outcome.events ?? []) {
    try {
      await deliverBookingEvent(event, context);
    } catch {
      context?.logger?.error(
        { code: 'BOOKING_DELIVERY_FAILED' },
        'Booking delivery failed after commit',
      );
    }
  }
  return outcome.value;
}
