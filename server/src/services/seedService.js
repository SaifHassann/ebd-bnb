import { ListingView, ListingStatsDaily } from '../models/ListingView.js';
import { AuditLog } from '../models/AuditLog.js';
import { AdminNote } from '../models/AdminNote.js';
import { PlatformSettings } from '../models/PlatformSettings.js';
import { Session } from '../models/Session.js';
import { AuthToken } from '../models/AuthToken.js';
import { DevEmail } from '../models/DevEmail.js';
import { Booking } from '../models/Booking.js';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Listing } from '../models/Listing.js';
import { PriceOverride } from '../models/PriceOverride.js';
import { ReservedNight } from '../models/ReservedNight.js';
import { buildFixtures, demoAccounts } from '../../seed/fixtures.js';
import { promoteAdmin } from './adminService.js';
import { now } from '../utils/clock.js';
import { prepareSeedPhotos, listingPhotos } from '../../seed/photos.js';

export async function seedDatabase({ privacySecret }) {
  const fixtures = buildFixtures(now(), privacySecret);
  const photos = await prepareSeedPhotos();
  fixtures.listings.forEach((listing, index) => {
    listing.photos = listingPhotos(photos, listing.propertyType, index);
  });
  const hashes = await Promise.all(demoAccounts.map(({ password }) => bcrypt.hash(password, 12)));
  for (let index = 0; index < 3; index++) fixtures.users[index].passwordHash = hashes[index];
  await mongoose.connection.dropDatabase();
  for (const Model of [
    ListingView,
    ListingStatsDaily,
    User,
    Listing,
    PriceOverride,
    ReservedNight,
    Session,
    AuthToken,
    DevEmail,
    Booking,
    AuditLog,
    AdminNote,
    PlatformSettings,
  ])
    await Model.createIndexes();
  for (const user of fixtures.users)
    if (user.roles.includes('host')) user.preferredMode = 'hosting';
  await User.insertMany(fixtures.users);
  await promoteAdmin('admin@ebdbnb.test');
  await Listing.insertMany(fixtures.listings);
  await PriceOverride.insertMany(fixtures.overrides);
  await ReservedNight.insertMany(fixtures.reservedNights);
  return { users: fixtures.users.length, listings: fixtures.listings.length };
}

export function demoBanner() {
  return `DEMO ACCOUNTS (development/test only):\n${demoAccounts.map(({ email, password }) => `${email} / ${password}`).join('\n')}`;
}
