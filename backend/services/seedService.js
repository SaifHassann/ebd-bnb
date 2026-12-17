import { randomBytes } from 'node:crypto';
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
import { ProcessedWebhookEvent, SimulatedPaymentReceipt } from '../models/ProcessedWebhookEvent.js';
import { Conversation, Message, Notification } from '../models/BookingCommunication.js';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { Listing } from '../models/Listing.js';
import { PriceOverride } from '../models/PriceOverride.js';
import { ReservedNight } from '../models/ReservedNight.js';
import { buildFixtures, demoAccounts, secureDemoAccount, fixtureId } from '../seed/fixtures.js';
import { promoteAdmin } from './adminService.js';
import { now } from '../utils/clock.js';
import { prepareSeedPhotos, listingPhotos } from '../seed/photos.js';
import { seedBookings } from './seedBookingService.js';
import { passwordIssues } from '@ebd/shared';
import { AppError } from '../utils/AppError.js';

export async function assertSeedUsers(fixtures, force = false) {
  if (force) return;
  const identities = new Map(fixtures.users.map((user) => [String(user._id), user.email]));
  identities.set(fixtureId(46), secureDemoAccount.email);
  const users = await User.find().select('_id email').lean();
  if (users.some((user) => identities.get(String(user._id)) !== user.email))
    throw new AppError(
      409,
      'NON_SEED_USERS',
      'Seed refused: this database contains non-seed users. Back up the database and pass --force only if you intend to erase it.',
    );
}

export async function seedDatabase({
  privacySecret,
  currency,
  fees,
  secureDemoKey,
  identityOnly = false,
  production = false,
  disposable = false,
  adminPassword,
  cloudinaryUrl,
  force = false,
}) {
  const publishedPasswords = [...demoAccounts, secureDemoAccount].map(
    (account) => account.password,
  );
  if (
    production &&
    (!adminPassword ||
      passwordIssues(adminPassword, 'admin@ebdbnb.test').length ||
      (!disposable && publishedPasswords.includes(adminPassword)))
  )
    throw new AppError(
      400,
      'SEED_ADMIN_PASSWORD_REQUIRED',
      'Set a private, non-demo SEED_ADMIN_PASSWORD before production seeding (10+ characters, at most 72 UTF-8 bytes, no email name/common password).',
    );
  if (production) secureDemoKey = undefined;
  const fixtures = buildFixtures(now(), privacySecret);
  await assertSeedUsers(fixtures, force);
  if (!identityOnly) {
    const photos = await prepareSeedPhotos({
      cloudinaryUrl,
      bundledAssets: production && !cloudinaryUrl,
    });
    fixtures.listings.forEach((listing, index) => {
      listing.photos = listingPhotos(photos, listing.propertyType, index);
    });
  }
  const hashes = await Promise.all(
    demoAccounts.map(({ password }, index) =>
      bcrypt.hash(
        index === 2 && adminPassword
          ? adminPassword
          : production && !disposable
            ? randomBytes(32).toString('base64url')
            : password,
        12,
      ),
    ),
  );
  for (let index = 0; index < 3; index++) fixtures.users[index].password = hashes[index];
  // Cloud uploads can take time; check again immediately before destructive work.
  await assertSeedUsers(fixtures, force);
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
    SimulatedPaymentReceipt,
    AuditLog,
    AdminNote,
    PlatformSettings,
    Conversation,
    Message,
    Notification,
    QuickReply,
    ScheduledMessage,
  ];
  // Preserve other applications' data and existing indexes when replacing our sample records.
  const existing = new Set(
    (await mongoose.connection.db.listCollections({}, { nameOnly: true }).toArray()).map(
      ({ name }) => name,
    ),
  );
  await Promise.all(
    models
      .filter((Model) => existing.has(Model.collection.name))
      .map((Model) => Model.collection.deleteMany({})),
  );
  // Submit the complete schema index list in one command per collection. Every unique and TTL
  // constraint is ready before the first seed write, with one replication barrier per collection.
  await Promise.all(
    models.map(async (Model) => {
      const indexes = Model.schema.indexes().map(([key, options]) => ({ key, ...options }));
      if (indexes.length) await Model.collection.createIndexes(indexes);
      else await Model.createCollection();
    }),
  );
  for (const user of fixtures.users)
    if (user.roles.includes('host')) user.preferredMode = 'hosting';
  await User.insertMany(fixtures.users);
  if (secureDemoKey)
    await User.create({
      _id: fixtureId(46),
      firstName: 'Lina',
      lastName: 'Secure',
      email: secureDemoAccount.email,
      password: await bcrypt.hash(secureDemoAccount.password, 12),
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
