import mongoose from 'mongoose';
import { Booking } from '../models/Booking.js';
import { Listing } from '../models/Listing.js';
import { User } from '../models/User.js';
import { Conversation } from '../models/BookingCommunication.js';
import { reconcileBooking, reconcileBookings } from './bookingLifecycleService.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
import { bookingLedger } from './ledgerService.js';
const trusted = mongoose.trusted;
export async function requireParticipant(id, user, session = null) {
  const booking = await Booking.findById(id).session(session).lean();
  if (!booking) throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found');
  if (
    ![booking.guestId, booking.hostId].some((id) => String(id) === String(user._id)) &&
    !user.roles.includes('admin')
  )
    throw new AppError(403, 'FORBIDDEN', 'Only booking participants may view this reservation');
  return booking;
}
export function bookingDto(booking, user) {
  const owner = String(booking.hostId) === String(user._id) || user.roles.includes('admin');
  const privateAccess = owner || (booking.status === 'confirmed' && Boolean(user.emailVerifiedAt));
  const terms = booking.bookedTerms;
  return {
    ...Object.fromEntries(
      [
        '_id',
        'code',
        'listingId',
        'guestId',
        'hostId',
        'type',
        'status',
        'checkIn',
        'checkOut',
        'nights',
        'guests',
        'priceSnapshot',
        'policySnapshot',
        'messageToHost',
        'holdExpiresAt',
        'requestExpiresAt',
        'statusHistory',
        'reviewWindowClosesAt',
        'createdAt',
        'cancellation',
      ].map((key) => [key, booking[key]]),
    ),
    bookedTerms: {
      title: terms.title,
      photos: terms.photos,
      timezone: terms.timezone,
      checkInFrom: terms.checkInFrom,
      checkInTo: terms.checkInTo,
      checkOut: terms.checkOut,
      scheduledCheckInAt: terms.scheduledCheckInAt,
      scheduledCheckOutAt: terms.scheduledCheckOutAt,
      address: privateAccess
        ? terms.address
        : { city: terms.address?.city, country: terms.address?.country },
      ...(privateAccess ? { location: terms.location } : {}),
    },
    payment: {
      provider: booking.payment?.provider,
      status: booking.payment?.status,
      paidAt: booking.payment?.paidAt,
      method: booking.payment?.method,
    },
    refunds: booking.refunds?.map(({ amount, at, reason, status }) => ({
      amount,
      at,
      reason,
      status,
    })),
    canCancel:
      (booking.status === 'confirmed' && (owner || terms.scheduledCheckInAt > now())) ||
      (booking.status === 'pending_payment' &&
        String(booking.guestId) === String(user._id) &&
        terms.scheduledCheckInAt > now()),
    contactSupport: booking.status === 'confirmed' && terms.scheduledCheckInAt <= now(),
  };
}
export async function getBooking(id, user, context) {
  await requireParticipant(id, user);
  const booking = await reconcileBooking(id, context);
  const result = bookingDto(booking, user);
  const listing = await Listing.findById(booking.listingId)
    .select('status deletedAt +guidebook +checkInInstructions')
    .lean();
  result.listingUnavailable =
    !listing || listing.status === 'suspended' || Boolean(listing.deletedAt);
  const people = await User.find({ _id: trusted({ $in: [booking.guestId, booking.hostId] }) })
    .select('firstName lastName avatar.url emailVerifiedAt bio languages homeCity createdAt')
    .lean();
  const profile = (id) => people.find((p) => String(p._id) === String(id));
  result.guest = profile(booking.guestId);
  result.host = profile(booking.hostId);
  const conversation = await Conversation.findOne({
    listingId: booking.listingId,
    guestId: booking.guestId,
  })
    .select('_id')
    .lean();
  result.conversationId = conversation?._id;
  if (
    String(user._id) === String(booking.hostId) ||
    user.roles.includes('admin') ||
    (booking.status === 'confirmed' && user.emailVerifiedAt)
  ) {
    result.guidebook = listing?.guidebook ?? {};
    result.checkInInstructions = listing?.checkInInstructions ?? '';
  }
  return result;
}
export async function bookingReceipt(id, user, context) {
  await requireParticipant(id, user);
  const booking = await reconcileBooking(id, context);
  if (!booking.payment?.paidAt)
    throw new AppError(409, 'PAYMENT_REQUIRED', 'A receipt is available after payment');
  const result = bookingDto(booking, user);
  if (String(user._id) === String(booking.hostId) || user.roles.includes('admin'))
    result.ledger = await bookingLedger(id);
  return result;
}
export async function paymentHistory(query, user, context) {
  await reconcileBookings({ guestId: user._id }, context);
  const filter = { guestId: user._id, 'payment.paidAt': trusted({ $exists: true }) };
  const [rows, total] = await Promise.all([
    Booking.find(filter)
      .sort({ 'payment.paidAt': -1, _id: -1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);
  return {
    data: rows.map((row) => bookingDto(row, user)),
    total,
    page: query.page,
    limit: query.limit,
  };
}
export async function listBookings(query, user, context) {
  if (query.role === 'host' && !user.roles.includes('host'))
    throw new AppError(403, 'FORBIDDEN', 'Host access required');
  const filter = { [query.role === 'host' ? 'hostId' : 'guestId']: user._id };
  await reconcileBookings(filter, context);
  if (query.tab === 'pending') filter.status = 'requested';
  else if (['past', 'completed'].includes(query.tab)) filter.status = 'completed';
  else if (query.tab === 'cancelled')
    filter.status = trusted({
      $in: [
        'cancelled_by_guest',
        'cancelled_by_host',
        'cancelled_by_admin',
        'expired',
        'declined',
        'withdrawn',
      ],
    });
  else if (query.tab === 'current') {
    filter.status = 'confirmed';
    filter['bookedTerms.scheduledCheckInAt'] = trusted({ $lte: now() });
  } else {
    filter.status = trusted({ $in: ['requested', 'pending_payment', 'confirmed'] });
    if (query.role === 'host') {
      filter.status = trusted({ $in: ['pending_payment', 'confirmed'] });
      filter['bookedTerms.scheduledCheckInAt'] = trusted({ $gt: now() });
    }
  }
  const [rows, total] = await Promise.all([
    Booking.find(filter)
      .sort({ checkIn: 1, _id: 1 })
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    Booking.countDocuments(filter),
  ]);
  return {
    data: rows.map((b) => bookingDto(b, user)),
    total,
    page: query.page,
    limit: query.limit,
  };
}
