import { refreshSuperhosts } from './superhostService.js';
import { randomUUID } from 'node:crypto';
import { User } from '../models/User.js';
import { Listing } from '../models/Listing.js';
import { selfUser, selfUserProjection } from '../utils/userDto.js';
import { AppError } from '../utils/AppError.js';
import { pageOf } from './adminReadService.js';
import { publicFilter, publicListing, publicListingProjection } from './listingService.js';
import { reconcileReviewWindows } from './reviewLifecycleService.js';
import { processPhoto } from '../providers/storage/images.js';
import { createStorage } from '../providers/storage/index.js';
import { createLocalStorage } from '../providers/storage/local.js';
export async function publicProfile(id) {
  await refreshSuperhosts({}, { hostId: id });
  const user = await User.findOne({ _id: id, status: 'active' })
    .select(
      'firstName lastName avatar.url bio languages homeCity emailVerifiedAt hostStats.superhost roles createdAt',
    )
    .lean();
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'Profile not found');
  return {
    _id: user._id,
    firstName: user.firstName,
    lastName: user.lastName,
    avatar: user.avatar?.url ? { url: user.avatar.url } : undefined,
    bio: user.bio,
    languages: user.languages,
    homeCity: user.homeCity,
    emailVerified: Boolean(user.emailVerifiedAt),
    isHost: user.roles.includes('host'),
    superhost: user.hostStats?.superhost ?? false,
    createdAt: user.createdAt,
  };
}
export async function profileListings(id, query, context) {
  await publicProfile(id);
  await reconcileReviewWindows({ subjectUserId: id }, context);
  const result = await pageOf(
    Listing,
    { ...(await publicFilter()), hostId: id },
    query,
    publicListingProjection,
  );
  return { ...result, data: result.data.map(publicListing) };
}
export async function updateProfile(input, user) {
  const updated = await User.findOneAndUpdate(
    { _id: user._id, status: 'active' },
    { $set: input },
    { returnDocument: 'after', runValidators: true },
  )
    .select(selfUserProjection)
    .lean();
  if (!updated) throw new AppError(404, 'USER_NOT_FOUND', 'Account not found');
  return { user: selfUser(updated) };
}
export async function updateAvatar(file, user, context) {
  const storage = createStorage(context.env);
  const variants = await processPhoto(file?.buffer, { widths: [400], square: true });
  const key = `avatar-${randomUUID()}`,
    photo = await storage.save(key, variants);
  let previous;
  try {
    previous = await User.findOneAndUpdate(
      { _id: user._id, status: 'active' },
      { $set: { avatar: { url: photo.url, publicId: photo.publicId } } },
      { returnDocument: 'before' },
    )
      .select('avatar')
      .lean();
    if (!previous) throw new AppError(404, 'USER_NOT_FOUND', 'Account not found');
  } catch (error) {
    await storage.remove(key, photo.widths).catch(() => {});
    throw error;
  }
  if (previous.avatar?.publicId?.startsWith('avatar-')) {
    try {
      const oldStorage = previous.avatar.url.startsWith('/uploads/')
        ? createLocalStorage()
        : createStorage(context.env);
      await oldStorage.remove(previous.avatar.publicId, { 400: previous.avatar.url });
    } catch {
      context.logger?.warn({ code: 'AVATAR_CLEANUP_FAILED' }, 'Old avatar cleanup failed');
    }
  }
  return { user: selfUser(await User.findById(user._id).select(selfUserProjection).lean()) };
}
