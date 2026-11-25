import {
  addDays,
  dateInTimezone,
  nightRange,
  calculatePrice,
  DEFAULT_FEES,
  REVIEW_CATEGORIES,
} from '@ebd/shared';
import { fixtureId } from '../seed/fixtures.js';
import { Booking } from '../models/Booking.js';
import { Listing } from '../models/Listing.js';
import { ReservedNight } from '../models/ReservedNight.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { Conversation, Message } from '../models/BookingCommunication.js';
import { Review } from '../models/Review.js';
import { Wishlist } from '../models/Wishlist.js';
import { bookedTermsFor } from './bookingService.js';
import { summarizeListingRatings } from './reviewLifecycleService.js';
import { now } from '../utils/clock.js';
const guestComments = [
  'The apartment was spotless and the arrival instructions were easy to follow. We enjoyed having cafés within walking distance.',
  'A relaxing base for exploring the area. The beds were comfortable and our host answered questions quickly. We would happily return.',
  'The space looked just like the photos. There was a little street noise in the evening, but the thoughtful local tips made our trip easier.',
  'We appreciated the warm welcome and the well-equipped kitchen. Everything was ready on arrival and checkout was straightforward.',
  'A lovely place for a short break. The location worked well for us, although we needed a taxi for a few of the places we wanted to visit.',
  'Our host was helpful without being intrusive. The rooms were bright, the Wi-Fi worked well and we felt at home for the whole stay.',
  'Good value and plenty of space to unwind after sightseeing. A few small furnishings showed wear, but everything we needed worked.',
  'The quiet mornings were a highlight. Clear directions helped us find the entrance and the host shared excellent neighbourhood recommendations.',
  'A comfortable two-night stay with an easy arrival. We liked the layout and the nearby shops; an extra towel would have been useful.',
  'Beautiful surroundings and a friendly welcome. The property was clean, communication was clear and we had a memorable visit.',
];
const overallScores = [5, 5, 4, 5, 4, 5, 5, 4, 5, 3];
const categoryScores = [5, 4, 5, 5, 4, 5, 3];

export async function seedReviews({ currency = 'USD', fees = DEFAULT_FEES } = {}) {
  const listings = await Listing.find().select('+location').sort({ _id: 1 });
  const bookings = [],
    nights = [],
    earnings = [],
    conversations = [],
    messages = [],
    reviews = [];
  // 132 real stays + 16 reciprocal reviews + the original demo pair = 150 published reviews.
  for (let index = 0; index < 132; index++) {
    const listing = listings[index < 12 ? 0 : 1 + ((index - 12) % 52)];
    const today = dateInTimezone(now(), listing.timezone);
    const checkOut = addDays(today, -30 - index * 2),
      checkIn = addDays(checkOut, -2);
    const terms = bookedTermsFor(listing, { checkIn, checkOut });
    const priceSnapshot = {
      ...calculatePrice({ checkIn, checkOut, pricing: listing.pricing, fees }),
      currency,
      fees,
    };
    const id = fixtureId(71000 + index),
      guestId = fixtureId(16 + (index % 30));
    const createdAt = new Date(terms.scheduledCheckInAt.getTime() - 20 * 86400000),
      paidAt = new Date(createdAt.getTime() + (listing.settings.instantBook ? 120000 : 3720000));
    const submittedAt = new Date(terms.scheduledCheckOutAt.getTime() + 86400000),
      closesAt = new Date(terms.scheduledCheckOutAt.getTime() + 14 * 86400000);
    const paired = index < 16,
      publishedAt = paired ? submittedAt : closesAt;
    bookings.push({
      _id: id,
      code: `EBD-HIST${String(index + 1).padStart(3, '0')}`,
      listingId: listing._id,
      guestId,
      hostId: listing.hostId,
      type: listing.settings.instantBook ? 'instant' : 'request',
      status: 'completed',
      checkIn,
      checkOut,
      nights: 2,
      guests: { adults: 1, children: 0, infants: 0, pets: 0 },
      priceSnapshot,
      policySnapshot: listing.settings.cancellationPolicy,
      bookedTerms: terms,
      messageToHost:
        'Thank you for hosting my visit. I will arrive during the afternoon check-in window.',
      payment: {
        provider: 'simulated',
        externalId: `sim_${id}`,
        status: 'succeeded',
        paidAt,
        method: 'Simulated test card',
      },
      reviewWindowClosesAt: closesAt,
      statusHistory: [
        ...(!listing.settings.instantBook
          ? [{ status: 'requested', at: createdAt, by: guestId }]
          : []),
        {
          status: 'pending_payment',
          at: new Date(createdAt.getTime() + (listing.settings.instantBook ? 0 : 3600000)),
          by: listing.settings.instantBook ? guestId : listing.hostId,
        },
        { status: 'confirmed', at: paidAt, by: guestId },
        { status: 'completed', at: terms.scheduledCheckOutAt },
      ],
      createdAt,
      updatedAt: terms.scheduledCheckOutAt,
    });
    for (const date of nightRange(checkIn, checkOut))
      nights.push({
        listingId: listing._id,
        date,
        kind: 'booking',
        bookingId: id,
        attemptId: `seed-history-${index}`,
        createdAt: paidAt,
        updatedAt: paidAt,
      });
    const availableAt = new Date(terms.scheduledCheckInAt.getTime() + 86400000),
      payoutDueAt = new Date(terms.scheduledCheckInAt.getTime() + 3 * 86400000);
    earnings.push({
      bookingId: id,
      hostId: listing.hostId,
      key: 'earning',
      type: 'earning',
      amount: priceSnapshot.hostPayout,
      currency,
      status: 'paid_out',
      availableAt,
      payoutDueAt,
      paidOutAt: payoutDueAt,
      createdAt: paidAt,
      updatedAt: payoutDueAt,
    });
    const conversationId = fixtureId(72000 + index);
    conversations.push({
      _id: conversationId,
      listingId: listing._id,
      guestId,
      hostId: listing.hostId,
      lastMessageAt: terms.scheduledCheckOutAt,
      lastMessagePreview: `${bookings.at(-1).code}: stay completed.`,
      unread: { guest: 0, host: 0 },
      createdAt,
      updatedAt: terms.scheduledCheckOutAt,
    });
    messages.push(
      {
        conversationId,
        kind: 'system',
        body: `${bookings.at(-1).code}: booking confirmed.`,
        createdAt: paidAt,
        updatedAt: paidAt,
      },
      {
        conversationId,
        kind: 'system',
        body: `${bookings.at(-1).code}: stay completed.`,
        createdAt: terms.scheduledCheckOutAt,
        updatedAt: terms.scheduledCheckOutAt,
      },
    );
    const overall =
      String(listing.hostId) === fixtureId(2)
        ? index % 11 === 0
          ? 4
          : 5
        : overallScores[index % overallScores.length];
    const ratings = {
      overall,
      ...Object.fromEntries(
        REVIEW_CATEGORIES.map(([key], category) => [
          key,
          categoryScores[(index * 3 + category) % categoryScores.length],
        ]),
      ),
    };
    reviews.push({
      _id: fixtureId(73000 + index),
      bookingId: id,
      listingId: listing._id,
      authorId: guestId,
      subjectUserId: listing.hostId,
      direction: 'guest_to_listing',
      ratings,
      comment: guestComments[index % guestComments.length],
      publishedAt,
      createdAt: submittedAt,
      updatedAt: publishedAt,
      ...(index % 9 === 0
        ? {
            hostResponse: {
              text: 'Thank you for sharing your experience. It was a pleasure to welcome you, and your suggestions are appreciated.',
              at: new Date(publishedAt.getTime() + 3600000),
            },
          }
        : {}),
    });
    if (paired)
      reviews.push({
        _id: fixtureId(74000 + index),
        bookingId: id,
        listingId: listing._id,
        authorId: listing.hostId,
        subjectUserId: guestId,
        direction: 'host_to_guest',
        ratings: { overall: index % 4 === 0 ? 4 : 5 },
        comment:
          'A considerate guest who kept us informed about arrival and treated the space with care. We would be happy to host again.',
        publishedAt,
        createdAt: submittedAt,
        updatedAt: publishedAt,
      });
  }
  await Booking.insertMany(bookings);
  await ReservedNight.insertMany(nights);
  await LedgerEntry.insertMany(earnings);
  await Conversation.insertMany(conversations);
  await Message.insertMany(messages);
  await Review.insertMany(reviews);
  // Group the actual inserted stays and published ratings once. Seeded and live review summaries use the same calculation.
  const [bookingDates, reviewGroups] = await Promise.all([
    Booking.aggregate([{ $group: { _id: '$listingId', earliest: { $min: '$createdAt' } } }]),
    Review.aggregate([
      { $match: { direction: 'guest_to_listing', publishedAt: { $lte: now() }, hiddenAt: null } },
      { $group: { _id: '$listingId', reviews: { $push: { ratings: '$ratings' } } } },
    ]),
  ]);
  const firstBooking = new Map(bookingDates.map((row) => [String(row._id), row.earliest]));
  const feedback = new Map(reviewGroups.map((row) => [String(row._id), row.reviews]));
  // Only this fixture loader backdates the listing's immutable creation time.
  await Listing.collection.bulkWrite(
    listings.map((listing) => {
      const key = String(listing._id);
      const first = firstBooking.get(key).getTime();
      return {
        updateOne: {
          filter: { _id: listing._id },
          update: {
            $set: {
              createdAt: new Date(first - 2 * 86400000),
              publishedAt: new Date(first - 86400000),
              updatedAt: now(),
              ratingSummary: summarizeListingRatings(feedback.get(key) ?? []),
            },
          },
        },
      };
    }),
  );
  await Wishlist.create({
    _id: fixtureId(80001),
    userId: fixtureId(1),
    name: 'Next escapes',
    listingIds: [fixtureId(1002), fixtureId(1003), fixtureId(1046)],
  });
}
