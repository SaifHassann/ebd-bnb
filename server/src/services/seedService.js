import { encryptSecret } from '../utils/twoFactorCrypto.js';
import { seedOperations } from './seedOperationsService.js';
import { seedMessaging } from './seedMessagingService.js';
import { seedReviews } from './seedReviewService.js';
import { QuickReply, ScheduledMessage } from '../models/HostMessaging.js';
import { Wishlist } from '../models/Wishlist.js';
import { ListingView, ListingStatsDaily } from '../models/ListingView.js';
import { AuditLog } from '../models/AuditLog.js';
import { AdminNote } from '../models/AdminNote.js';
import { PlatformSettings } from '../models/PlatformSettings.js';
import { Session } from '../models/Session.js';
import { AuthToken } from '../models/AuthToken.js';
import { DevEmail } from '../models/DevEmail.js';
import { Booking } from '../models/Booking.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { Review } from '../models/Review.js';
import { Report } from '../models/Report.js';
import { ProcessedWebhookEvent } from '../models/ProcessedWebhookEvent.js';
import { Conversation, Message, Notification } from '../models/BookingCommunication.js';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Listing } from '../models/Listing.js';
import { PriceOverride } from '../models/PriceOverride.js';
import { ReservedNight } from '../models/ReservedNight.js';
import { buildFixtures, demoAccounts, secureDemoAccount, fixtureId } from '../../seed/fixtures.js';
import { promoteAdmin } from './adminService.js';
import { now } from '../utils/clock.js';
import { prepareSeedPhotos, listingPhotos } from '../../seed/photos.js';
import { seedBookings } from './seedBookingService.js';

export async function seedDatabase({
  privacySecret,
  currency,
  fees,
  secureDemoKey,
  identityOnly = false,
}) {
  const fixtures = buildFixtures(now(), privacySecret);
  if (!identityOnly) {
    const photos = await prepareSeedPhotos();
    fixtures.listings.forEach((listing, index) => {
      listing.photos = listingPhotos(photos, listing.propertyType, index);
    });
  }
  const hashes = await Promise.all(demoAccounts.map(({ password }) => bcrypt.hash(password, 12)));
  for (let index = 0; index < 3; index++) fixtures.users[index].passwordHash = hashes[index];
  await mongoose.connection.dropDatabase();
  const models = [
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
    LedgerEntry,
    Review,
    Wishlist,
    Report,
    ProcessedWebhookEvent,
    AuditLog,
    AdminNote,
    PlatformSettings,
    Conversation,
    Message,
    Notification,
    QuickReply,
    ScheduledMessage,
  ];
  // Independent collections can build their indexes together before any fixtures are inserted.
  await Promise.all(models.map((Model) => Model.createIndexes()));
  for (const user of fixtures.users)
    if (user.roles.includes('host')) user.preferredMode = 'hosting';
  await User.insertMany(fixtures.users);
  if (secureDemoKey)
    await User.create({
      _id: fixtureId(46),
      firstName: 'Lina',
      lastName: 'Secure',
      email: secureDemoAccount.email,
      passwordHash: await bcrypt.hash(secureDemoAccount.password, 12),
      emailVerifiedAt: now(),
      roles: ['guest'],
      twoFactor: {
        enabled: true,
        secretEnc: encryptSecret(secureDemoAccount.secret, secureDemoKey, fixtureId(46)),
        backupCodeHashes: [],
      },
    });
  await promoteAdmin('admin@ebdbnb.test');
  if (identityOnly) {
    // The audit launcher owns this throwaway database. Keep only authentication identities.
    await AuditLog.deleteMany({});
    return { users: fixtures.users.length + (secureDemoKey ? 1 : 0), listings: 0 };
  }
  await Listing.insertMany(fixtures.listings);
  await PriceOverride.insertMany(fixtures.overrides);
  await ReservedNight.insertMany(fixtures.reservedNights);
  await seedBookings({ currency, fees });
  await seedReviews({ currency, fees });
  await seedMessaging();
  await seedOperations({ currency, fees });
  return {
    users: fixtures.users.length + (secureDemoKey ? 1 : 0),
    listings: fixtures.listings.length,
  };
}

export function demoBanner({ secure = false } = {}) {
  return `DEMO ACCOUNTS (development/test only):\n${demoAccounts.map(({ email, password }) => `${email} / ${password}`).join('\n')}${secure ? `\n${secureDemoAccount.email} / ${secureDemoAccount.password}\nPUBLIC DEMO TOTP SETUP SECRET (development/test only): ${secureDemoAccount.secret}` : ''}`;
}
