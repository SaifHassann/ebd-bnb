import mongoose from 'mongoose';
import { addDays, nightRange } from '@ebd/shared';
import { Listing } from '../models/Listing.js';
import { Booking } from '../models/Booking.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { ReservedNight } from '../models/ReservedNight.js';
import { ListingStatsDaily } from '../models/ListingView.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { now } from '../utils/clock.js';
import { occupancy, ratio } from '../utils/hostMetrics.js';
import { reconcileLedger } from './ledgerService.js';
import { reconcileBookings } from './bookingLifecycleService.js';
import { reconcileReviewWindows } from './reviewLifecycleService.js';
import { refreshSuperhosts } from './superhostService.js';
import { AppError } from '../utils/AppError.js';
const trusted = mongoose.trusted;
const id = (value) => String(value);
export async function reportingListings(user, listingId) {
  const listings = await Listing.find({ hostId: user._id })
    .select('title status deletedAt createdAt publishedAt')
    .sort({ title: 1 })
    .lean();
  if (listingId && !listings.some((l) => id(l._id) === listingId))
    throw new AppError(403, 'FORBIDDEN', 'Choose one of your own listings');
  return listings;
}
const zeroBuckets = () => ({ upcoming: 0, pending: 0, available: 0, paid_out: 0, net: 0 });
const addBuckets = (target, source) =>
  Object.keys(zeroBuckets()).forEach((key) => (target[key] += source[key]));
export async function hostEarnings(query, user, context, exportAll = false) {
  const year = query.year ?? now().getUTCFullYear();
  const listings = await reportingListings(user, query.listingId);
  await reconcileBookings({ hostId: user._id }, context);
  await reconcileLedger({ hostId: user._id });
  const bookings = await Booking.find({
    hostId: user._id,
    checkIn: trusted({ $gte: `${year}-01-01`, $lt: `${year + 1}-01-01` }),
    ...(query.listingId ? { listingId: query.listingId } : {}),
  })
    .sort({ checkIn: 1, _id: 1 })
    .lean();
  const ledger = await LedgerEntry.find({
    hostId: user._id,
    bookingId: trusted({ $in: bookings.map((b) => b._id) }),
  }).lean();
  const rows = bookings
    .filter((b) => ledger.some((e) => id(e.bookingId) === id(b._id)))
    .map((booking) => {
      const buckets = zeroBuckets();
      const entries = ledger.filter((e) => id(e.bookingId) === id(booking._id));
      for (const entry of entries) {
        const category =
          entry.status === 'pending' && booking.bookedTerms.scheduledCheckInAt > now()
            ? 'upcoming'
            : entry.status;
        buckets[category] += entry.amount;
        buckets.net += entry.amount;
      }
      return {
        bookingId: booking._id,
        code: booking.code,
        listingId: booking.listingId,
        title: booking.bookedTerms.title,
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        status: booking.status,
        currency: booking.priceSnapshot.currency,
        gross: entries.filter((e) => e.type === 'earning').reduce((s, e) => s + e.amount, 0),
        adjustments: entries
          .filter((e) => e.type === 'adjustment')
          .reduce((s, e) => s + e.amount, 0),
        ...buckets,
      };
    });
  const months = Array.from({ length: 12 }, (_, i) => ({
    month: `${year}-${String(i + 1).padStart(2, '0')}`,
    ...zeroBuckets(),
  }));
  const totals = zeroBuckets(),
    ytd = zeroBuckets(),
    through = now().toISOString().slice(0, 10);
  for (const row of rows) {
    addBuckets(totals, row);
    addBuckets(
      months[Number(row.checkIn.slice(5, 7)) - 1],
      Object.fromEntries(Object.keys(zeroBuckets()).map((k) => [k, row[k]])),
    );
    if (row.checkIn <= through) addBuckets(ytd, row);
  }
  const { page = 1, limit = 20 } = query;
  return {
    year,
    through,
    currency: context.env.CURRENCY,
    listings: listings.map((l) => ({ _id: l._id, title: l.title })),
    listingId: query.listingId ?? null,
    totals,
    ytd,
    months,
    rows: exportAll ? rows : rows.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total: rows.length,
    simulated: true,
  };
}
export async function hostInsights(query, user, context, exportAll = false) {
  const listings = await reportingListings(user, query.listingId);
  await reconcileBookings({ hostId: user._id }, context);
  await reconcileReviewWindows({ subjectUserId: user._id }, context);
  await refreshSuperhosts(context, { hostId: user._id, force: true });
  const to = now().toISOString().slice(0, 10),
    from = addDays(to, -query.days);
  const selected = listings.filter((l) => !query.listingId || id(l._id) === query.listingId);
  const filter = { listingId: trusted({ $in: selected.map((l) => l._id) }) };
  const [nights, views, bookings, reviews, account] = await Promise.all([
    ReservedNight.find({
      ...filter,
      date: trusted({ $gte: from, $lt: to }),
      kind: trusted({ $in: ['booking', 'block'] }),
    }).lean(),
    ListingStatsDaily.find({ ...filter, date: trusted({ $gte: from, $lt: to }) }).lean(),
    Booking.find({ hostId: user._id, ...filter }).lean(),
    Review.find({
      ...filter,
      direction: 'guest_to_listing',
      hiddenAt: null,
      publishedAt: trusted({ $gte: new Date(from), $lt: new Date(to) }),
    }).lean(),
    User.findById(user._id).select('hostStats').lean(),
  ]);
  const rows = selected.map((listing) => {
    const own = (list) => list.filter((r) => id(r.listingId) === id(listing._id));
    const history = own(nights),
      viewCount = own(views).reduce((s, r) => s + r.views, 0);
    const booked = history.filter((n) => n.kind === 'booking');
    const periodBookings = own(bookings).filter(
      (b) => b.createdAt >= new Date(from) && b.createdAt < new Date(to),
    );
    const conversions = periodBookings.filter(
      (b) => b.payment?.paidAt && b.statusHistory.some((h) => h.status === 'confirmed'),
    ).length;
    const firstBookable = listing.publishedAt
      ? new Date(listing.publishedAt).toISOString().slice(0, 10)
      : to;
    const rangeStart = firstBookable > from ? (firstBookable < to ? firstBookable : to) : from;
    const rangeNights = rangeStart < to ? nightRange(rangeStart, to).length : 0;
    const blocked = history.filter((n) => n.kind === 'block' && n.date >= rangeStart).length;
    let accommodation = 0;
    for (const booking of own(bookings)) {
      const dates = new Set(
        booked.filter((n) => id(n.bookingId) === id(booking._id)).map((n) => n.date),
      );
      const price = booking.priceSnapshot;
      const base = price.perNight.filter((n) => dates.has(n.date)).reduce((s, n) => s + n.price, 0);
      accommodation += price.accommodation
        ? Math.round((base * price.discounted) / price.accommodation)
        : 0;
    }
    const feedback = own(reviews);
    return {
      listingId: listing._id,
      title: listing.title,
      ...occupancy(booked.length, rangeNights, blocked),
      views: viewCount,
      bookings: periodBookings.length,
      conversions,
      conversion: ratio(conversions, viewCount),
      accommodation,
      averageNightlyRate: booked.length ? Math.round(accommodation / booked.length) : null,
      reviewCount: feedback.length,
      rating: ratio(
        feedback.reduce((s, r) => s + r.ratings.overall, 0),
        feedback.length,
      ),
      ratingTrend: [...new Set(feedback.map((r) => r.publishedAt.toISOString().slice(0, 7)))]
        .sort()
        .map((month) => {
          const records = feedback.filter((r) => r.publishedAt.toISOString().startsWith(month));
          return {
            month,
            rating: ratio(
              records.reduce((s, r) => s + r.ratings.overall, 0),
              records.length,
            ),
            reviews: records.length,
          };
        }),
    };
  });
  const { page = 1, limit = 20 } = query;
  return {
    from,
    to,
    days: query.days,
    currency: context.env.CURRENCY,
    listings: listings.map((l) => ({ _id: l._id, title: l.title })),
    rows: exportAll ? rows : rows.slice((page - 1) * limit, page * limit),
    page,
    limit,
    total: rows.length,
    superhost: account.hostStats,
  };
}
export async function payoutPreferences(user) {
  const record = await User.findById(user._id).select('+payoutPreferences').lean();
  return {
    method: record.payoutPreferences?.method ?? 'demo_wallet',
    schedule: record.payoutPreferences?.schedule ?? 'weekly',
    simulated: true,
  };
}
export async function savePayoutPreferences(input, user) {
  await User.updateOne({ _id: user._id }, { $set: { payoutPreferences: input } });
  return { ...input, simulated: true };
}
