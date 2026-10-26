import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Listing } from '../models/Listing.js';
import { Booking } from '../models/Booking.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { ListingStatsDaily } from '../models/ListingView.js';
import { reconcileBookings } from './bookingLifecycleService.js';
import { reconcileLedger } from './ledgerService.js';
import { publicFilter } from './listingService.js';
import { now } from '../utils/clock.js';
import { reportRange, refundedAmount } from '../utils/reporting.js';
import { ratio } from '../utils/hostMetrics.js';
const trusted = mongoose.trusted;
const empty = () => ({
  bookings: 0,
  confirmed: 0,
  cancellations: 0,
  gmv: 0,
  refunds: 0,
  net: 0,
  hostNet: 0,
  views: 0,
});
const add = (target, source) => Object.keys(empty()).forEach((key) => (target[key] += source[key]));
export async function adminAnalytics(query, context) {
  await reconcileBookings({}, context);
  await reconcileLedger();
  const range = reportRange(query, now());
  const [bookings, views, users, activeListings] = await Promise.all([
    Booking.find({ createdAt: trusted({ $gte: range.start, $lt: range.end }) }).lean(),
    ListingStatsDaily.find({ date: trusted({ $gte: range.from, $lte: range.to }) }).lean(),
    User.countDocuments({ createdAt: trusted({ $gte: range.start, $lt: range.end }) }),
    Listing.countDocuments(await publicFilter()),
  ]);
  const ledger = await LedgerEntry.find({
    bookingId: trusted({ $in: bookings.map((b) => b._id) }),
  }).lean();
  const series = range.dates.map((date) => ({ date, ...empty() })),
    cities = new Map(),
    totals = empty();
  for (const booking of bookings) {
    const refunded = refundedAmount(booking),
      gmv = booking.payment?.paidAt ? booking.priceSnapshot.total : 0;
    const metrics = {
      ...empty(),
      bookings: 1,
      confirmed: booking.statusHistory.some((h) => h.status === 'confirmed') ? 1 : 0,
      cancellations:
        booking.status.startsWith('cancelled_by_') &&
        booking.statusHistory.some((h) => h.status === 'confirmed')
          ? 1
          : 0,
      gmv,
      refunds: refunded,
      net: gmv - refunded,
      hostNet: ledger
        .filter((e) => String(e.bookingId) === String(booking._id))
        .reduce((s, e) => s + e.amount, 0),
    };
    add(
      series.find((s) => s.date === booking.createdAt.toISOString().slice(0, 10)),
      metrics,
    );
    add(totals, metrics);
    const city = booking.bookedTerms.address?.city || 'Unknown city';
    if (!cities.has(city)) cities.set(city, { city, ...empty() });
    add(cities.get(city), metrics);
  }
  for (const view of views) {
    series.find((s) => s.date === view.date).views += view.views;
    totals.views += view.views;
  }
  return {
    from: range.from,
    to: range.to,
    currency: context.env.CURRENCY,
    users,
    activeListings,
    totals,
    cancellationRate: ratio(totals.cancellations, totals.confirmed),
    conversion: ratio(totals.confirmed, totals.views),
    series,
    cities: [...cities.values()].sort((a, b) => b.gmv - a.gmv || a.city.localeCompare(b.city)),
  };
}
