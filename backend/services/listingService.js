import { now } from '../utils/clock.js';
import { priceHistogram } from '../utils/priceHistogram.js';
import { refreshSuperhosts } from './superhostService.js';
import mongoose from 'mongoose';
import { Listing } from '../models/Listing.js';
import { User } from '../models/User.js';
import { calculatePrice, dateInTimezone } from '@ebd/shared';
import { inventoryFor, stayError, quoteFor, calendarFor } from './availabilityService.js';
import { effectiveSettings } from './settingsService.js';
import { countListingView } from './listingViewService.js';
import { AppError } from '../utils/AppError.js';
import { reconcileReviewWindows } from './reviewLifecycleService.js';

export const publicListingProjection =
  'hostId title description propertyType roomType categories capacity amenities address.city address.region address.country neighbourhood publicLocation timezone photos.url photos.widths photos.caption photos.order pricing settings houseRules safety ratingSummary publishedAt';

export function publicListing(listing) {
  return {
    _id: listing._id,
    hostId: listing.hostId,
    title: listing.title,
    description: listing.description,
    propertyType: listing.propertyType,
    roomType: listing.roomType,
    categories: listing.categories,
    capacity: listing.capacity,
    amenities: listing.amenities,
    address: {
      city: listing.address?.city,
      region: listing.address?.region,
      country: listing.address?.country,
    },
    neighbourhood: listing.neighbourhood,
    publicLocation: listing.publicLocation,
    timezone: listing.timezone,
    photos: listing.photos.map(({ url, widths, caption, order }) => ({
      url,
      widths,
      caption,
      order,
    })),
    pricePerNight: listing.pricing.pricePerNight,
    pricing: listing.pricing,
    settings: listing.settings,
    houseRules: listing.houseRules,
    safety: listing.safety,
    ratingSummary: listing.ratingSummary,
    publishedAt: listing.publishedAt,
  };
}

export async function publicFilter() {
  const hosts = await User.find({ status: 'active' }).select('_id').lean();
  return {
    status: 'listed',
    deletedAt: null,
    hostId: mongoose.trusted({ $in: hosts.map(({ _id }) => _id) }),
  };
}

export async function listListings(input, env, context) {
  await reconcileReviewWindows({}, context);
  await refreshSuperhosts(context);
  const { q, category, page, limit } = input;
  const filter = await publicFilter();
  if (q) filter.$text = mongoose.trusted({ $search: q });
  if (category) filter.categories = category;
  for (const key of ['propertyType', 'roomType']) if (input[key]) filter[key] = input[key];
  for (const key of ['bedrooms', 'beds', 'bathrooms'])
    if (input[key]) filter[`capacity.${key}`] = mongoose.trusted({ $gte: input[key] });
  filter['capacity.guests'] = mongoose.trusted({
    $gte: (input.adults ?? 1) + (input.children ?? 0),
  });
  if (input.pets) filter['houseRules.pets'] = true;
  if (input.instantBook !== undefined) filter['settings.instantBook'] = input.instantBook;
  if (input.amenities?.length) filter.amenities = mongoose.trusted({ $all: input.amenities });
  if (input.superhost !== undefined) {
    const hosts = await User.find({ status: 'active', 'hostStats.superhost': input.superhost })
      .select('_id')
      .lean();
    filter.hostId = mongoose.trusted({ $in: hosts.map((h) => h._id) });
  }
  if (input.bbox) {
    const [west, south, east, north] = input.bbox;
    filter.publicLocation = mongoose.trusted({
      $geoWithin: {
        $geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [west, south],
              [east, south],
              [east, north],
              [west, north],
              [west, south],
            ],
          ],
        },
      },
    });
  }
  const candidates = await Listing.find(filter).select(publicListingProjection).lean();
  const inventory = input.checkIn
    ? await inventoryFor(candidates, input.checkIn, input.checkOut, null, context)
    : null;
  const fees = input.checkIn ? (await effectiveSettings(env)).fees : undefined;
  const badges = await User.find({ roles: 'host' }).select('_id hostStats.superhost').lean();
  const rows = [];
  const distribution = [];
  for (const listing of candidates) {
    let quote;
    if (inventory) {
      const nights = inventory.get(String(listing._id));
      if (stayError(listing, input, nights)) continue;
      quote = calculatePrice({
        ...input,
        asOfDate: dateInTimezone(now(), listing.timezone || 'UTC'),
        pricing: listing.pricing,
        overrides: nights.overrides,
        fees,
      });
    }
    const nightly = quote ? quote.discounted / quote.nights : listing.pricing.pricePerNight;
    if (input.histogram) distribution.push(Math.round(nightly));
    if (
      (input.minPrice !== undefined && nightly < input.minPrice) ||
      (input.maxPrice !== undefined && nightly > input.maxPrice)
    )
      continue;
    rows.push({
      ...publicListing(listing),
      superhost: badges.some(
        (h) => String(h._id) === String(listing.hostId) && h.hostStats?.superhost,
      ),
      ...(quote ? { quote } : {}),
      nightly,
    });
  }
  const recommended = (l) => (l.ratingSummary?.avg ?? 0) * Math.log1p(l.ratingSummary?.count ?? 0);
  rows.sort((a, b) => {
    const tie =
      new Date(b.publishedAt) - new Date(a.publishedAt) ||
      String(a._id).localeCompare(String(b._id));
    switch (input.sort) {
      case 'price_asc':
        return a.nightly - b.nightly || tie;
      case 'price_desc':
        return b.nightly - a.nightly || tie;
      case 'rating':
        return (b.ratingSummary?.avg ?? 0) - (a.ratingSummary?.avg ?? 0) || tie;
      case 'newest':
        return tie;
      default:
        return recommended(b) - recommended(a) || tie;
    }
  });
  return {
    data: rows.slice((page - 1) * limit, page * limit).map(({ nightly: _nightly, ...row }) => row),
    page,
    limit,
    total: rows.length,
    ...(input.histogram ? { priceHistogram: priceHistogram(distribution) } : {}),
  };
}
export async function publicDocument(id, context) {
  await reconcileReviewWindows({ listingId: id }, context);
  const listing = await Listing.findOne({ ...(await publicFilter()), _id: id })
    .select(publicListingProjection)
    .lean();
  if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  return listing;
}
export async function getListing(id, context) {
  await refreshSuperhosts(context);
  const listing = await publicDocument(id, context);
  const host = await User.findById(listing.hostId)
    .select('firstName avatar.url createdAt hostStats.superhost hostStats.responseRate')
    .lean();
  const first = await Listing.findOne({
    hostId: listing.hostId,
    publishedAt: mongoose.trusted({ $ne: null }),
  })
    .select('publishedAt')
    .sort({ publishedAt: 1 })
    .lean();
  return {
    ...publicListing(listing),
    host: {
      firstName: host.firstName,
      avatar: host.avatar?.url,
      joinedAt: host.createdAt,
      hostingSince: first?.publishedAt,
      superhost: host.hostStats?.superhost ?? false,
      responseRate: host.hostStats?.responseRate ?? null,
    },
  };
}
export async function viewedListing(id, cookie, secret, context) {
  const listing = await getListing(id, context);
  const visitor = await countListingView(id, cookie, secret);
  return { listing, visitor };
}
export async function listingDestinations({ q }) {
  const listings = await Listing.find(await publicFilter())
    .select('address.city address.region address.country')
    .lean();
  return {
    data: [
      ...new Set(
        listings
          .flatMap((l) => Object.values(l.address ?? {}))
          .filter((v) => typeof v === 'string' && v.toLowerCase().includes(q.toLowerCase())),
      ),
    ].sort(),
  };
}
export async function listingCalendar(id, input, context) {
  const listing = await publicDocument(id, context);
  const inventory = await inventoryFor([listing], input.from, input.to, null, context);
  return {
    from: input.from,
    to: input.to,
    data: calendarFor(listing, input, inventory.get(String(id))),
  };
}
export async function listingQuote(id, input, env, context) {
  const listing = await publicDocument(id, context);
  const inventory = await inventoryFor([listing], input.checkIn, input.checkOut, null, context);
  return quoteFor(listing, input, inventory.get(String(id)), (await effectiveSettings(env)).fees);
}
