import mongoose from 'mongoose';
import { Listing } from '../models/Listing.js';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

const projection =
  'hostId title description propertyType roomType categories capacity amenities address.city address.region address.country neighbourhood publicLocation timezone photos.url photos.widths photos.caption photos.order pricing settings houseRules safety ratingSummary publishedAt';

function publicListing(listing) {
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

async function publicFilter() {
  const hosts = await User.find({ status: 'active' }).select('_id').lean();
  return {
    status: 'listed',
    deletedAt: null,
    hostId: mongoose.trusted({ $in: hosts.map(({ _id }) => _id) }),
  };
}

export async function listListings({ q, category, page, limit }) {
  const filter = await publicFilter();
  // Only this server-constructed operator is trusted; q has already been parsed as a string.
  if (q) filter.$text = mongoose.trusted({ $search: q });
  if (category) filter.categories = category;
  const [listings, total] = await Promise.all([
    Listing.find(filter)
      .select(projection)
      .sort({ publishedAt: -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Listing.countDocuments(filter),
  ]);
  return { data: listings.map(publicListing), page, limit, total };
}

export async function getListing(id) {
  const listing = await Listing.findOne({ ...(await publicFilter()), _id: id })
    .select(projection)
    .lean();
  if (!listing) throw new AppError(404, 'LISTING_NOT_FOUND', 'Listing not found');
  return publicListing(listing);
}
