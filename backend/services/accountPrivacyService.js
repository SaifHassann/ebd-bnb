import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Listing } from '../models/Listing.js';
import { Booking } from '../models/Booking.js';
import { Review } from '../models/Review.js';
import { Wishlist } from '../models/Wishlist.js';
import { Session } from '../models/Session.js';
import { AuthToken } from '../models/AuthToken.js';
import { DevEmail } from '../models/DevEmail.js';
import { Report } from '../models/Report.js';
import { AdminNote } from '../models/AdminNote.js';
import { QuickReply, ScheduledMessage } from '../models/HostMessaging.js';
import { Conversation, Message, Notification } from '../models/BookingCommunication.js';
import { selfUser } from '../utils/userDto.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
import { bookingDto } from './bookingReadService.js';
import { verifiedGoogle } from './googleAuthService.js';
import { securityUser, touchSecurityUser } from './securityHelpers.js';
import { verifyAccountIdentity } from './securityService.js';
import { releaseNights } from './reservationService.js';
import { transitionBooking } from './bookingTransitionService.js';
import { bookingTransaction } from './bookingEventService.js';
import { createLocalStorage } from '../providers/storage/local.js';
import { createStorage } from '../providers/storage/index.js';

const participant = (id) => ({ $or: [{ guestId: id }, { hostId: id }] });
export async function exportAccount(auth) {
  const id = auth.user._id;
  const [profile, listings, bookings, reviews, conversations] = await Promise.all([
    User.findById(id).lean(),
    Listing.find({ hostId: id })
      .select(
        'title description status propertyType roomType categories capacity amenities address neighbourhood pricing settings photos.url houseRules createdAt',
      )
      .lean(),
    Booking.find(participant(id)).sort({ createdAt: 1 }).lean(),
    Review.find({ authorId: id })
      .select('bookingId listingId direction ratings comment publishedAt createdAt')
      .lean(),
    Conversation.find(participant(id)).distinct('_id'),
  ]);
  if (!profile || profile.status === 'deleted')
    throw new AppError(401, 'UNAUTHENTICATED', 'Sign in to export your account');
  const messages = await Message.find({
    conversationId: mongoose.trusted({ $in: conversations }),
    hiddenAt: null,
  })
    .select('conversationId senderId kind body createdAt')
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  return {
    exportedAt: now(),
    profile: selfUser(profile),
    listings,
    bookings: bookings.map((b) => bookingDto(b, { ...auth.user, roles: [] })),
    reviews,
    messages,
  };
}
export async function deleteAccount(input, auth, context) {
  const google = input.credential ? await verifiedGoogle(input.credential, context) : null;
  const id = auth.user._id;
  const media = await bookingTransaction(async (session) => {
    const user = await securityUser(id, session);
    if (user.password && !input.password)
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        'Enter your current password to delete this account',
      );
    await verifyAccountIdentity(user, input, google, context.env);
    await touchSecurityUser(user, session);
    const active = {
      ...participant(id),
      status: 'confirmed',
      'bookedTerms.scheduledCheckOutAt': mongoose.trusted({ $gt: now() }),
    };
    if (await Booking.exists(active).session(session))
      throw new AppError(
        409,
        'ACTIVE_BOOKINGS',
        'Complete or cancel your upcoming and current confirmed stays before deleting your account.',
      );
    const pending = await Booking.find({
      ...participant(id),
      status: mongoose.trusted({ $in: ['requested', 'pending_payment'] }),
    })
      .session(session)
      .lean();
    const events = [];
    for (const booking of pending) {
      const status =
        booking.status === 'pending_payment'
          ? 'expired'
          : String(booking.guestId) === String(id)
            ? 'withdrawn'
            : 'declined';
      await releaseNights(booking._id, session);
      const result = await transitionBooking(booking, status, session, {
        by: id,
        reason: 'ACCOUNT_DELETED',
      });
      events.push(result.event);
    }
    const ownedListings = await Listing.find({ hostId: id })
      .select('photos')
      .session(session)
      .lean();
    const media = ownedListings.flatMap((listing) =>
      listing.photos.filter((photo) => photo.publicId?.startsWith('upload-')),
    );
    if (user.avatar?.publicId?.startsWith('avatar-'))
      media.push({
        publicId: user.avatar.publicId,
        url: user.avatar.url,
        widths: { 400: user.avatar.url },
      });
    await Listing.updateMany(
      { hostId: id },
      {
        $set: {
          status: 'unlisted',
          deletedAt: now(),
          photos: [],
          title: 'Former listing',
          description: '',
        },
        $unset: {
          address: 1,
          location: 1,
          publicLocation: 1,
          guidebook: 1,
          checkInInstructions: 1,
          calendarTokenHash: 1,
        },
      },
      { session },
    );
    // Ordinary edits cannot change booked terms. At erasure, clear identifying fields after the last stay.
    await Booking.collection.updateMany(
      { hostId: id },
      {
        $set: { 'bookedTerms.title': 'Former listing', 'bookedTerms.photos': [] },
        $unset: {
          'bookedTerms.address.line1': '',
          'bookedTerms.address.postalCode': '',
          'bookedTerms.location': '',
        },
      },
      { session },
    );
    await Report.updateMany(
      { reporterId: id },
      { $set: { details: 'Report details removed by former user' } },
      { session },
    );
    await Message.updateMany(
      { senderId: id },
      { $set: { body: 'Message removed by former user' } },
      { session },
    );
    await Conversation.updateMany(
      participant(id),
      { $unset: { lastMessagePreview: 1 } },
      { session },
    );
    await Booking.updateMany({ guestId: id }, { $unset: { messageToHost: 1 } }, { session });
    for (const model of [Session, AuthToken, Wishlist, Notification, AdminNote])
      await model.deleteMany({ userId: id }, { session });
    for (const model of [QuickReply, ScheduledMessage])
      await model.deleteMany({ hostId: id }, { session });
    await DevEmail.deleteMany({ to: user.email }, { session });
    await User.replaceOne(
      { _id: id },
      {
        firstName: 'Former user',
        email: id + '@deleted.invalid',
        status: 'deleted',
        roles: [],
        createdAt: user.createdAt,
      },
      { session },
    );
    return { value: media, events };
  }, context);
  context.io?.in('user:' + id).disconnectSockets(true);
  for (const item of media) {
    try {
      const storage = item.url.startsWith('/uploads/')
        ? createLocalStorage()
        : createStorage(context.env);
      await storage.remove(item.publicId, item.widths);
    } catch {
      context.logger?.warn(
        { code: 'ACCOUNT_MEDIA_CLEANUP_FAILED', publicId: item.publicId },
        'Deleted account media requires storage cleanup',
      );
    }
  }
}
