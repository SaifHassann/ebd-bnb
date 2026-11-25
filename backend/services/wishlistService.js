import { opaqueToken, hashToken } from '../utils/authCrypto.js';
import mongoose from 'mongoose';
import { reconcileReviewWindows } from './reviewLifecycleService.js';
import { Wishlist } from '../models/Wishlist.js';
import { Listing } from '../models/Listing.js';
import {
  publicFilter,
  publicListing,
  publicListingProjection,
  publicDocument,
} from './listingService.js';
import { pageOf } from './adminReadService.js';
import { AppError } from '../utils/AppError.js';
async function ownWishlist(id, user) {
  const list = await Wishlist.findById(id).lean();
  if (!list) throw new AppError(404, 'WISHLIST_NOT_FOUND', 'Wishlist not found');
  if (String(list.userId) !== String(user._id))
    throw new AppError(403, 'FORBIDDEN', 'This wishlist is private');
  return list;
}
function summary(list, listings) {
  const first = list.listingIds
    .map((id) => listings.find((listing) => String(listing._id) === String(id)))
    .find(Boolean);
  return {
    _id: list._id,
    name: list.name,
    sharingEnabled: Boolean(list.sharingEnabled),
    listingIds: list.listingIds,
    count: list.listingIds.length,
    cover: first?.photos?.[0]
      ? { url: first.photos[0].url, caption: first.photos[0].caption }
      : null,
    createdAt: list.createdAt,
  };
}
async function visibleListings(ids) {
  return Listing.find({ ...(await publicFilter()), _id: mongoose.trusted({ $in: ids }) })
    .select(publicListingProjection)
    .lean();
}
export async function listWishlists(query, user) {
  const result = await pageOf(Wishlist, { userId: user._id }, query);
  const listings = await visibleListings(result.data.flatMap((list) => list.listingIds));
  return { ...result, data: result.data.map((list) => summary(list, listings)) };
}
export async function createWishlist(input, user) {
  return summary((await Wishlist.create({ userId: user._id, name: input.name })).toObject(), []);
}
export async function getWishlist(id, query, user, context) {
  const list = await ownWishlist(id, user);
  await reconcileReviewWindows({ listingId: mongoose.trusted({ $in: list.listingIds }) }, context);
  const listings = await visibleListings(list.listingIds);
  const ordered = list.listingIds
    .map((id) => listings.find((row) => String(row._id) === String(id)))
    .filter(Boolean);
  return {
    wishlist: summary(list, listings),
    data: ordered
      .slice((query.page - 1) * query.limit, query.page * query.limit)
      .map(publicListing),
    total: ordered.length,
    page: query.page,
    limit: query.limit,
    unavailableListingIds: list.listingIds.filter(
      (id) => !listings.some((row) => String(row._id) === String(id)),
    ),
    unavailableCount: list.listingIds.length - ordered.length,
  };
}
export async function renameWishlist(id, input, user) {
  await ownWishlist(id, user);
  const list = await Wishlist.findOneAndUpdate(
    { _id: id, userId: user._id },
    { $set: { name: input.name } },
    { returnDocument: 'after', runValidators: true },
  ).lean();
  if (!list) throw new AppError(404, 'WISHLIST_NOT_FOUND', 'Wishlist not found');
  return summary(list, await visibleListings(list.listingIds));
}
export async function deleteWishlist(id, user) {
  await ownWishlist(id, user);
  await Wishlist.deleteOne({ _id: id, userId: user._id });
}
export async function changeWishlistListing(id, listingId, add, user, context) {
  await ownWishlist(id, user);
  if (add) await publicDocument(listingId, context);
  const list = await Wishlist.findOneAndUpdate(
    { _id: id, userId: user._id },
    add ? { $addToSet: { listingIds: listingId } } : { $pull: { listingIds: listingId } },
    { returnDocument: 'after' },
  ).lean();
  if (!list) throw new AppError(404, 'WISHLIST_NOT_FOUND', 'Wishlist not found');
  return summary(list, await visibleListings(list.listingIds));
}

export async function setWishlistSharing(id, user, enable) {
  await ownWishlist(id, user);
  const token = enable ? opaqueToken() : null;
  const update = enable
    ? { $set: { shareTokenHash: hashToken(token), sharingEnabled: true } }
    : { $unset: { shareTokenHash: 1 }, $set: { sharingEnabled: false } };
  const result = await Wishlist.updateOne({ _id: id, userId: user._id }, update);
  if (!result.matchedCount) throw new AppError(404, 'WISHLIST_NOT_FOUND', 'Wishlist not found');
  return token && { path: '/shared-wishlist#' + token };
}
export async function sharedWishlist({ token, page, limit }) {
  const list = await Wishlist.findOne({ shareTokenHash: hashToken(token), sharingEnabled: true })
    .select('name listingIds')
    .lean();
  if (!list)
    throw new AppError(404, 'SHARE_NOT_FOUND', 'This wishlist link is no longer available');
  const listings = new Map((await visibleListings(list.listingIds)).map((l) => [String(l._id), l]));
  const visible = list.listingIds.map((id) => listings.get(String(id))).filter(Boolean);
  return {
    name: list.name,
    page,
    limit,
    total: visible.length,
    data: visible.slice((page - 1) * limit, page * limit).map(publicListing),
  };
}
