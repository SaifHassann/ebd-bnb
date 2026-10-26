import { addDays, dateInTimezone, calculatePrice, DEFAULT_FEES } from '@ebd/shared';
import { fixtureId } from '../../seed/fixtures.js';
import { Booking } from '../models/Booking.js';
import { Listing } from '../models/Listing.js';
import { Review } from '../models/Review.js';
import { Report } from '../models/Report.js';
import { bookedTermsFor } from './bookingService.js';
import { reserveNights } from './reservationService.js';
import { recordLedgerEntry, reconcileLedger } from './ledgerService.js';
import { persistBookingEvent } from './bookingEventService.js';
import { now } from '../utils/clock.js';

export async function seedBookings({ currency = 'USD', fees = DEFAULT_FEES } = {}) {
  const instant = now(),
    today = dateInTimezone(instant, 'Africa/Cairo');
  const scenarios = [
    { listing: 1001, start: 35, end: 38, status: 'confirmed' },
    { listing: 1002, start: -40, end: -37, status: 'completed', reviewed: true },
    { listing: 1001, start: -5, end: -2, status: 'completed' },
    { listing: 1002, start: 48, end: 51, status: 'cancelled_by_guest' },
    { listing: 1003, start: 60, end: 63, status: 'requested' },
  ];
  for (const [index, scenario] of scenarios.entries()) {
    const listing = await Listing.findById(fixtureId(scenario.listing)).select('+location');
    const checkIn = addDays(today, scenario.start),
      checkOut = addDays(today, scenario.end);
    const terms = bookedTermsFor(listing, { checkIn, checkOut });
    const price = {
      ...calculatePrice({ checkIn, checkOut, pricing: listing.pricing, fees }),
      fees,
      currency,
    };
    const id = fixtureId(70001 + index),
      requested = scenario.status === 'requested';
    const createdAt = new Date(
      Math.min(instant.getTime() - 3600000, terms.scheduledCheckInAt.getTime() - 20 * 86400000),
    );
    const paidAt = new Date(createdAt.getTime() + 120000);
    const history = requested
      ? [{ status: 'requested', at: createdAt, by: fixtureId(1) }]
      : [
          { status: 'pending_payment', at: createdAt, by: fixtureId(1) },
          { status: 'confirmed', at: paidAt, by: fixtureId(1) },
        ];
    const cancelled = scenario.status === 'cancelled_by_guest';
    if (cancelled)
      history.push({
        status: scenario.status,
        at: instant,
        by: fixtureId(1),
        reason: 'Travel dates changed',
      });
    if (scenario.status === 'completed')
      history.push({ status: 'completed', at: terms.scheduledCheckOutAt });
    const booking = await Booking.create({
      _id: id,
      code: `EBD-DEMO0${index + 1}`,
      listingId: listing._id,
      guestId: fixtureId(1),
      hostId: fixtureId(2),
      type: requested ? 'request' : 'instant',
      status: scenario.status,
      checkIn,
      checkOut,
      nights: price.nights,
      guests: { adults: 2, children: 0, infants: 0, pets: 0 },
      priceSnapshot: price,
      policySnapshot: listing.settings.cancellationPolicy,
      bookedTerms: terms,
      messageToHost: requested
        ? 'Hello Salma! We are visiting the oasis for a quiet weekend. Is a late afternoon arrival convenient?'
        : 'Looking forward to exploring the neighbourhood. Thank you for hosting us!',
      ...(requested
        ? { requestExpiresAt: new Date(createdAt.getTime() + 24 * 3600000) }
        : {
            payment: {
              provider: 'simulated',
              externalId: `sim_${id}`,
              status: cancelled ? 'refunded' : 'succeeded',
              paidAt,
              method: 'Simulated test card',
            },
          }),
      ...(cancelled
        ? {
            cancellation: {
              by: fixtureId(1),
              at: instant,
              reason: 'Travel dates changed',
              refundAmount: price.total,
            },
            refunds: [
              {
                amount: price.total,
                at: instant,
                reason: 'Travel dates changed',
                status: 'succeeded',
                externalId: `sim_refund_seed_${id}`,
              },
            ],
          }
        : {}),
      ...(scenario.status === 'completed'
        ? { reviewWindowClosesAt: new Date(terms.scheduledCheckOutAt.getTime() + 14 * 86400000) }
        : {}),
      statusHistory: history,
      createdAt,
      updatedAt: instant,
    });
    if (!requested) {
      await recordLedgerEntry(booking, 'earning', price.hostPayout, 'earning');
      if (cancelled)
        await recordLedgerEntry(booking, 'adjustment', -price.hostPayout, 'cancellation');
      else
        await reserveNights({
          listingId: listing._id,
          bookingId: id,
          checkIn,
          checkOut,
          kind: 'booking',
        });
    }
    await persistBookingEvent(booking, null, {
      message: booking.messageToHost,
      senderId: fixtureId(1),
    });
    if (scenario.reviewed) {
      await Review.create([
        {
          _id: fixtureId(75001),
          bookingId: id,
          listingId: listing._id,
          authorId: fixtureId(2),
          subjectUserId: fixtureId(1),
          direction: 'host_to_guest',
          ratings: { overall: 5 },
          comment:
            'Nour was a considerate guest, communicated arrival plans clearly and left the house beautifully tidy.',
          publishedAt: new Date(terms.scheduledCheckOutAt.getTime() + 86400000),
          createdAt: new Date(terms.scheduledCheckOutAt.getTime() + 86400000),
          updatedAt: new Date(terms.scheduledCheckOutAt.getTime() + 86400000),
        },
        {
          _id: fixtureId(75002),
          bookingId: id,
          listingId: listing._id,
          authorId: fixtureId(1),
          subjectUserId: fixtureId(2),
          direction: 'guest_to_listing',
          ratings: {
            overall: 5,
            cleanliness: 5,
            accuracy: 5,
            checkIn: 5,
            communication: 5,
            location: 5,
            value: 4,
          },
          comment:
            'A peaceful few days by the sea. Salma shared thoughtful local tips and made arrival very straightforward.',
          publishedAt: new Date(terms.scheduledCheckOutAt.getTime() + 86400000),
          createdAt: new Date(terms.scheduledCheckOutAt.getTime() + 86400000),
          updatedAt: new Date(terms.scheduledCheckOutAt.getTime() + 86400000),
        },
      ]);
      await Listing.updateOne(
        { _id: listing._id },
        {
          $set: {
            ratingSummary: {
              avg: 5,
              count: 1,
              categories: {
                cleanliness: 5,
                accuracy: 5,
                checkIn: 5,
                communication: 5,
                location: 5,
                value: 4,
              },
            },
          },
        },
      );
    }
    await Listing.updateOne(
      { _id: listing._id },
      {
        $set: {
          guidebook: {
            wifiName: 'Welcome Home',
            wifiPassword: 'DemoStay602',
            houseManual:
              'Please keep the stairwell quiet after 10 pm. Switch off the air conditioning when heading out. Fresh towels are in the bedroom cupboard.',
            recommendations:
              'Walk to the neighbourhood bakery in the morning. Your host can recommend a quiet dinner spot in the reservation conversation.',
          },
          checkInInstructions:
            'Meet Salma at the building entrance between 3 pm and 10 pm. Send your arrival time in the reservation conversation.',
        },
      },
    );
  }
  await reconcileLedger();
  await Report.create([
    {
      reporterId: fixtureId(1),
      targetType: 'listing',
      targetId: fixtureId(1001),
      bookingId: fixtureId(70001),
      reason: 'other',
      details: 'Could support help clarify the arrival arrangements for our upcoming trip?',
    },
    {
      reporterId: fixtureId(2),
      targetType: 'user',
      targetId: fixtureId(1),
      bookingId: fixtureId(70005),
      reason: 'other',
      details: 'Requesting help coordinating the arrival time for this reservation request.',
    },
  ]);
}
