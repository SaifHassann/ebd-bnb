import { AdminNote } from '../models/AdminNote.js';
import mongoose from 'mongoose';
import { addDays, dateInTimezone, calculatePrice, DEFAULT_FEES } from '@ebd/shared';
import { fixtureId } from '../../seed/fixtures.js';
import { Booking } from '../models/Booking.js';
import { Listing } from '../models/Listing.js';
import { ListingStatsDaily } from '../models/ListingView.js';
import { Report } from '../models/Report.js';
import { Review } from '../models/Review.js';
import { Message, Conversation, Notification } from '../models/BookingCommunication.js';
import { User } from '../models/User.js';
import { bookedTermsFor } from './bookingService.js';
import { reserveNights } from './reservationService.js';
import { recordLedgerEntry, reconcileLedger } from './ledgerService.js';
import { persistBookingEvent } from './bookingEventService.js';
import { recordAudit } from './auditService.js';
import { refreshSuperhosts } from './superhostService.js';
import { now } from '../utils/clock.js';
export async function seedOperations({ currency = 'USD', fees = DEFAULT_FEES } = {}) {
  const scenarios = [
    { listing: 1004, start: 0, end: 2 },
    { listing: 1005, start: 1, end: 4 },
    { listing: 1006, start: -2, end: 0 },
    { listing: 1002, start: -1, end: 1 },
    { listing: 1001, start: -2, end: 2 },
  ];
  for (const [index, scenario] of scenarios.entries()) {
    const listing = await Listing.findById(fixtureId(scenario.listing)).select('+location');
    const today = dateInTimezone(now(), listing.timezone);
    const checkIn = addDays(today, scenario.start),
      checkOut = addDays(today, scenario.end);
    const terms = bookedTermsFor(listing, { checkIn, checkOut });
    const price = {
      ...calculatePrice({ checkIn, checkOut, pricing: listing.pricing, fees }),
      currency,
      fees,
    };
    const createdAt = new Date(terms.scheduledCheckInAt.getTime() - 10 * 86400000),
      paidAt = new Date(createdAt.getTime() + 3600000);
    const guestId = fixtureId(16 + index),
      completed = terms.scheduledCheckOutAt <= now();
    const booking = await Booking.create({
      _id: fixtureId(76001 + index),
      code: `EBD-TODAY0${index + 1}`,
      listingId: listing._id,
      guestId,
      hostId: listing.hostId,
      type: 'request',
      status: completed ? 'completed' : 'confirmed',
      checkIn,
      checkOut,
      nights: price.nights,
      guests: { adults: 2, children: 0, infants: 0, pets: 0 },
      priceSnapshot: price,
      policySnapshot: listing.settings.cancellationPolicy,
      bookedTerms: terms,
      messageToHost:
        'We are looking forward to our visit. Could you recommend somewhere nearby for breakfast?',
      payment: {
        provider: 'simulated',
        externalId: `sim_today_${index}`,
        status: 'succeeded',
        paidAt,
        method: 'Simulated test card',
      },
      ...(completed
        ? { reviewWindowClosesAt: new Date(terms.scheduledCheckOutAt.getTime() + 14 * 86400000) }
        : {}),
      statusHistory: [
        { status: 'requested', at: createdAt, by: guestId },
        {
          status: 'pending_payment',
          at: new Date(createdAt.getTime() + 1800000),
          by: listing.hostId,
        },
        { status: 'confirmed', at: paidAt, by: guestId },
        ...(completed ? [{ status: 'completed', at: terms.scheduledCheckOutAt }] : []),
      ],
      createdAt,
      updatedAt: now(),
    });
    await reserveNights({
      listingId: listing._id,
      bookingId: booking._id,
      checkIn,
      checkOut,
      kind: 'booking',
    });
    await recordLedgerEntry(booking, 'earning', price.hostPayout, 'earning');
    await persistBookingEvent(booking, null, { message: booking.messageToHost, senderId: guestId });
  }
  // Daily aggregates survive the three-day visitor deduplication TTL; they contain no identity.
  const listings = await Listing.find().select('_id').lean(),
    stats = [];
  const today = now().toISOString().slice(0, 10);
  for (const [index, listing] of listings.entries())
    for (let days = 1; days <= 90; days++)
      stats.push({
        listingId: listing._id,
        date: addDays(today, -days),
        views: 8 + ((index * 7 + days * 3) % 38),
      });
  await ListingStatsDaily.insertMany(stats);
  await User.updateOne(
    { _id: fixtureId(2) },
    { $set: { payoutPreferences: { method: 'demo_wallet', schedule: 'weekly' } } },
  );
  const review = await Review.findById(fixtureId(73000));
  const conversation = await Conversation.findOne({
    listingId: fixtureId(1003),
    guestId: fixtureId(1),
  });
  const message = await Message.findOne({ conversationId: conversation._id, kind: 'text' }).sort({
    createdAt: -1,
  });
  const resolvedId = fixtureId(78001),
    note = 'Arrival details were clarified with both participants. No restriction was needed.';
  await Report.create([
    {
      _id: resolvedId,
      reporterId: fixtureId(1),
      targetType: 'listing',
      targetId: fixtureId(1002),
      reason: 'other',
      details: 'Please clarify the published checkout time.',
      status: 'resolved',
      resolutionNote: note,
      handledBy: fixtureId(3),
      handledAt: now(),
    },
    {
      _id: fixtureId(78002),
      reporterId: fixtureId(2),
      targetType: 'review',
      targetId: review._id,
      bookingId: review.bookingId,
      reason: 'other',
      details: 'Please review this feedback for relevance to the completed stay.',
    },
    {
      _id: fixtureId(78003),
      reporterId: fixtureId(2),
      targetType: 'message',
      targetId: message._id,
      bookingId: fixtureId(70005),
      reason: 'other',
      details: 'Please check whether this arrival message follows the community guidelines.',
    },
  ]);
  await mongoose.connection.transaction((session) =>
    recordAudit(
      fixtureId(3),
      'report.decision',
      'report',
      resolvedId,
      note,
      { status: 'open' },
      { status: 'resolved', resolutionNote: note },
      session,
    ),
  );
  await Notification.create({
    userId: fixtureId(1),
    type: 'report_updated',
    title: 'Report resolved',
    body: note,
    link: '/notifications',
  });
  // A previously hosted property is awaiting a fresh publication review; all 53 properties remain.
  await Listing.updateOne({ _id: fixtureId(1045) }, { $set: { status: 'pending_review' } });
  const supportNote = await AdminNote.create({
    userId: fixtureId(1),
    actorId: fixtureId(3),
    text: 'Arrival support case reviewed with the host. The guest was sent the clarified checkout information.',
  });
  await mongoose.connection.transaction((session) =>
    recordAudit(
      fixtureId(3),
      'user.note',
      'user',
      fixtureId(1),
      'Internal note added',
      {},
      { noteId: String(supportNote._id) },
      session,
    ),
  );
  await reconcileLedger();
  await refreshSuperhosts({}, { force: true });
}
