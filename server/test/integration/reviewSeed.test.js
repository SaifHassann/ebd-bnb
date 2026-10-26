import { beforeAll, afterAll, it, expect } from 'vitest';
import { REVIEW_CATEGORIES, calculatePrice } from '@ebd/shared';
import { connectDatabase } from '../../src/config/database.js';
import { createLogger } from '../../src/config/logger.js';
import { testEnv } from '../helpers.js';
import { fixtureId } from '../../seed/fixtures.js';
import { Booking } from '../../src/models/Booking.js';
import { Review } from '../../src/models/Review.js';
import { Listing } from '../../src/models/Listing.js';
import { User } from '../../src/models/User.js';
import { ReservedNight } from '../../src/models/ReservedNight.js';
import { LedgerEntry } from '../../src/models/LedgerEntry.js';
import { Conversation, Message } from '../../src/models/BookingCommunication.js';
import { setClock, resetClock } from '../../src/utils/clock.js';
let close;
beforeAll(async () => {
  setClock(() => new Date('2028-06-01T12:00:00Z'));
  const env = testEnv();
  close = await connectDatabase(env, createLogger(env));
});
afterAll(async () => {
  resetClock();
  await close?.();
});
it('OQ-56: all 150 published reviews have legitimate completed stays, participants, inventory and money history', async () => {
  const [reviews, bookings, listings, users, nights, ledger, conversations, messages] =
    await Promise.all([
      Review.find().lean(),
      Booking.find().lean(),
      Listing.find().lean(),
      User.find().lean(),
      ReservedNight.find().lean(),
      LedgerEntry.find().lean(),
      Conversation.find().lean(),
      Message.find().lean(),
    ]);
  expect(reviews).toHaveLength(150);
  expect(bookings.filter((booking) => String(booking.guestId) === fixtureId(1))).toHaveLength(5);
  for (const review of reviews) {
    const booking = bookings.find((booking) => String(booking._id) === String(review.bookingId));
    expect(booking.status).toBe('completed');
    expect(booking.payment.status).toBe('succeeded');
    expect(String(review.listingId)).toBe(String(booking.listingId));
    expect(String(review.authorId)).toBe(
      String(review.direction === 'guest_to_listing' ? booking.guestId : booking.hostId),
    );
    expect(String(review.subjectUserId)).toBe(
      String(review.direction === 'guest_to_listing' ? booking.hostId : booking.guestId),
    );
    expect(booking.bookedTerms.scheduledCheckOutAt <= review.createdAt).toBe(true);
    expect(review.createdAt <= review.publishedAt).toBe(true);
    expect(review.createdAt < booking.reviewWindowClosesAt).toBe(true);
    expect(
      reviews.filter((other) => String(other.bookingId) === String(booking._id)).length === 2 ||
        review.publishedAt >= booking.reviewWindowClosesAt,
    ).toBe(true);
    expect(nights.filter((night) => String(night.bookingId) === String(booking._id))).toHaveLength(
      booking.nights,
    );
    expect(
      ledger
        .filter((row) => String(row.bookingId) === String(booking._id))
        .reduce((total, row) => total + row.amount, 0),
    ).toBe(booking.priceSnapshot.hostPayout);
    const conversation = conversations.find(
      (row) =>
        String(row.listingId) === String(booking.listingId) &&
        String(row.guestId) === String(booking.guestId),
    );
    expect(conversation).toBeTruthy();
    expect(
      messages.some((message) => String(message.conversationId) === String(conversation._id)),
    ).toBe(true);
    const listing = listings.find((listing) => String(listing._id) === String(booking.listingId));
    expect(listing.createdAt <= listing.publishedAt).toBe(true);
    expect(listing.publishedAt <= booking.createdAt).toBe(true);
    expect(
      users.find((user) => String(user._id) === String(booking.guestId)).createdAt <=
        booking.createdAt,
    ).toBe(true);
    if (booking.code.startsWith('EBD-HIST'))
      expect(booking.priceSnapshot.total).toBe(
        calculatePrice({
          checkIn: booking.checkIn,
          checkOut: booking.checkOut,
          pricing: listing.pricing,
          fees: booking.priceSnapshot.fees,
        }).total,
      );
  }
  for (const listing of listings) {
    const received = reviews.filter(
      (review) =>
        String(review.listingId) === String(listing._id) && review.direction === 'guest_to_listing',
    );
    expect(received.length).toBeGreaterThanOrEqual(2);
    expect(listing.ratingSummary.count).toBe(received.length);
    expect(listing.ratingSummary.avg).toBe(
      received.reduce((sum, review) => sum + review.ratings.overall, 0) / received.length,
    );
    for (const [key] of REVIEW_CATEGORIES)
      expect(listing.ratingSummary.categories[key]).toBe(
        received.reduce((sum, review) => sum + review.ratings[key], 0) / received.length,
      );
  }
  expect(
    new Set(
      reviews
        .filter((review) => review.direction === 'guest_to_listing')
        .map((review) => review.ratings.overall),
    ).size,
  ).toBeGreaterThan(2);
  expect(new Set(nights.map((night) => `${night.listingId}:${night.date}`)).size).toBe(
    nights.length,
  );
  for (const user of users) {
    const stays = bookings
      .filter(
        (booking) => String(booking.guestId) === String(user._id) && booking.status === 'completed',
      )
      .sort((a, b) => a.checkIn.localeCompare(b.checkIn));
    for (let index = 1; index < stays.length; index++)
      expect(stays[index - 1].checkOut <= stays[index].checkIn).toBe(true);
  }
});
