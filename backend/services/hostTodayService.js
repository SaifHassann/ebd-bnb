import mongoose from 'mongoose';
import { addDays, dateInTimezone } from '@ebd/shared';
import { Booking } from '../models/Booking.js';
import { User } from '../models/User.js';
import { Conversation, Message } from '../models/BookingCommunication.js';
import { now } from '../utils/clock.js';
import { reconcileBookings } from './bookingLifecycleService.js';
import { hostingReviews } from './reviewService.js';
import { refreshSuperhosts } from './superhostService.js';
const pageOf = (rows) => ({ data: rows.slice(0, 20), page: 1, limit: 20, total: rows.length });
export async function hostToday(user, context) {
  await reconcileBookings({ hostId: user._id }, context);
  await refreshSuperhosts(context, { hostId: user._id, force: true });
  const [bookings, conversations, pendingReviews, recentReviews, account] = await Promise.all([
    Booking.find({
      hostId: user._id,
      status: mongoose.trusted({ $in: ['requested', 'confirmed', 'completed'] }),
    })
      .sort({ checkIn: 1 })
      .lean(),
    Conversation.find({ hostId: user._id }).sort({ lastMessageAt: -1 }).lean(),
    hostingReviews({ tab: 'pending', page: 1, limit: 20 }, user, context),
    hostingReviews({ tab: 'received', page: 1, limit: 5 }, user, context),
    User.findById(user._id).select('firstName hostStats').lean(),
  ]);
  const people = await User.find({
    _id: mongoose.trusted({
      $in: [...bookings.map((b) => b.guestId), ...conversations.map((c) => c.guestId)],
    }),
  })
    .select('firstName lastName')
    .lean();
  const name = (guestId) => {
    const person = people.find((p) => String(p._id) === String(guestId));
    return person ? `${person.firstName} ${person.lastName}` : 'Guest';
  };
  const summary = (b) => ({
    _id: b._id,
    code: b.code,
    title: b.bookedTerms.title,
    guestName: name(b.guestId),
    checkIn: b.checkIn,
    checkOut: b.checkOut,
    timezone: b.bookedTerms.timezone,
    requestExpiresAt: b.requestExpiresAt,
  });
  const actions = {
    requests: [],
    checkInsToday: [],
    checkInsTomorrow: [],
    checkoutsToday: [],
    checkoutsTomorrow: [],
    current: [],
    upcoming: [],
  };
  for (const booking of bookings) {
    if (booking.status === 'requested') {
      actions.requests.push(summary(booking));
      continue;
    }
    const today = dateInTimezone(now(), booking.bookedTerms.timezone),
      tomorrow = addDays(today, 1);
    if (booking.status === 'confirmed') {
      if (booking.checkIn === today) actions.checkInsToday.push(summary(booking));
      if (booking.checkIn === tomorrow) actions.checkInsTomorrow.push(summary(booking));
      if (booking.bookedTerms.scheduledCheckInAt <= now()) actions.current.push(summary(booking));
      else if (booking.checkIn > tomorrow) actions.upcoming.push(summary(booking));
    }
    if (booking.checkOut === today) actions.checkoutsToday.push(summary(booking));
    if (booking.status === 'confirmed' && booking.checkOut === tomorrow)
      actions.checkoutsTomorrow.push(summary(booking));
  }
  const unanswered = [];
  for (const conversation of conversations) {
    const latest = await Message.findOne({
      conversationId: conversation._id,
      kind: 'text',
      hiddenAt: null,
    })
      .sort({ createdAt: -1, _id: -1 })
      .select('senderId createdAt')
      .lean();
    if (latest && String(latest.senderId) === String(conversation.guestId))
      unanswered.push({
        _id: conversation._id,
        guestName: name(conversation.guestId),
        at: latest.createdAt,
      });
  }
  return {
    firstName: account.firstName,
    asOf: now(),
    superhost: account.hostStats,
    ...Object.fromEntries(Object.entries(actions).map(([key, rows]) => [key, pageOf(rows)])),
    unanswered: pageOf(unanswered),
    pendingReviews,
    recentReviews,
  };
}
