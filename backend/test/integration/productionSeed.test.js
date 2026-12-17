import { beforeAll, afterAll, expect, it, vi } from 'vitest';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { v2 as cloudinary } from 'cloudinary';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { seedDatabase } from '../../services/seedService.js';
import { User } from '../../models/User.js';
import { Listing } from '../../models/Listing.js';
import { Booking } from '../../models/Booking.js';
import { Review } from '../../models/Review.js';
import { demoAccounts, secureDemoAccount } from '../../seed/fixtures.js';
import { productionSource } from '../helpers.js';

let memory;
const adminPassword = randomBytes(24).toString('base64url');
const options = {
  production: true,
  adminPassword,
  privacySecret: productionSource.LOCATION_PRIVACY_SECRET,
};
beforeAll(async () => {
  memory = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(memory.getUri(), { autoIndex: false, autoCreate: false });
});
afterAll(async () => {
  vi.restoreAllMocks();
  await mongoose.disconnect();
  await memory?.stop();
});

it('rejects absent/weak production admin passwords before any database deletion', async () => {
  await mongoose.connection.collection('preserved').insertOne({ value: 'keep' });
  for (const password of [
    undefined,
    'short',
    'contains-admin-name',
    ...demoAccounts.map((account) => account.password),
    secureDemoAccount.password,
  ])
    await expect(seedDatabase({ ...options, adminPassword: password })).rejects.toMatchObject({
      code: 'SEED_ADMIN_PASSWORD_REQUIRED',
    });
  expect(await mongoose.connection.collection('preserved').countDocuments()).toBe(1);
});

it('preserves existing database records when Cloudinary upload fails before reset', async () => {
  const upload = vi
    .spyOn(cloudinary.uploader, 'upload_stream')
    .mockImplementation((_config, callback) => ({
      end() {
        callback(new Error('provider offline'));
      },
    }));
  try {
    await expect(
      seedDatabase({ ...options, cloudinaryUrl: 'cloudinary://test-key:test-secret@seed-test' }),
    ).rejects.toThrow('provider offline');
    expect(await mongoose.connection.collection('preserved').countDocuments()).toBe(1);
  } finally {
    upload.mockRestore();
  }
});

it('uploads seed variants to Cloudinary, uses the private admin password and excludes the public TOTP identity', async () => {
  const upload = vi
    .spyOn(cloudinary.uploader, 'upload_stream')
    .mockImplementation((config, callback) => ({
      end() {
        callback(null, {
          secure_url: `https://res.cloudinary.com/seed-test/${config.public_id}.webp`,
        });
      },
    }));
  await seedDatabase({
    ...options,
    secureDemoKey: productionSource.TWO_FACTOR_ENCRYPTION_KEY,
    cloudinaryUrl: 'cloudinary://test-key:test-secret@seed-test',
  });
  expect(upload.mock.calls.length).toBeGreaterThanOrEqual(76 * 2);
  upload.mockRestore();
  const admin = await User.findOne({ email: 'admin@ebdbnb.test' }).select('+password');
  expect(await bcrypt.compare(adminPassword, admin.password)).toBe(true);
  expect(await bcrypt.compare(demoAccounts[2].password, admin.password)).toBe(false);
  expect(admin.roles).toContain('admin');
  for (const demo of demoAccounts.slice(0, 2)) {
    const account = await User.findOne({ email: demo.email }).select('+password');
    expect(await bcrypt.compare(demo.password, account.password)).toBe(false);
  }
  expect(await mongoose.connection.collection('preserved').countDocuments()).toBe(1);
  expect(await User.exists({ email: secureDemoAccount.email })).toBeNull();
  const reviews = await Review.find().select('ratings.overall').lean();
  expect(reviews).toHaveLength(150);
  expect(reviews.every(({ ratings }) => [1, 2, 3, 4, 5].includes(ratings.overall))).toBe(true);
  for (const listing of await Listing.find().lean())
    for (const photo of listing.photos) {
      expect(photo.url).toMatch(/^https:\/\/res\.cloudinary\.com\/seed-test\//);
      expect(
        Object.values(photo.widths).every((url) =>
          url.startsWith('https://res.cloudinary.com/seed-test/'),
        ),
      ).toBe(true);
    }
  expect((await Booking.findOne().lean()).bookedTerms.photos[0]).toMatch(
    /^https:\/\/res\.cloudinary\.com\/seed-test\//,
  );
});

it('blocks non-seed users including a seed-like email, preserves all data, and permits an explicit CLI --force', async () => {
  await User.create({ firstName: 'Real', lastName: 'Person', email: 'demo-99@ebdbnb.test' });
  const users = await User.countDocuments();
  const listing = await Listing.findOne().lean();
  const command = fileURLToPath(new URL('../../../scripts/database-command.js', import.meta.url));
  const env = {
    ...process.env,
    ...productionSource,
    MONGODB_URI: memory.getUri(),
    SEED_ADMIN_PASSWORD: adminPassword,
    CLOUDINARY_URL: '',
    BREVO_API_KEY: '',
  };
  const run = promisify(execFile);
  await expect(run(process.execPath, [command, 'seed'], { env })).rejects.toMatchObject({
    stderr: expect.stringContaining('contains non-seed users'),
  });
  expect(await User.countDocuments()).toBe(users);
  expect(await Listing.findById(listing._id).lean()).toEqual(listing);
  const output = await run(process.execPath, [command, 'seed', '--force'], { env });
  expect(output.stdout).toContain('Seeded 45 users and 53 listings');
  for (const privateValue of [
    adminPassword,
    secureDemoAccount.secret,
    ...[...demoAccounts, secureDemoAccount].map((item) => item.password),
  ])
    expect(output.stdout + output.stderr).not.toContain(privateValue);
  expect(await User.exists({ email: 'demo-99@ebdbnb.test' })).toBeNull();
  expect((await Listing.findOne().lean()).photos[0].url).toMatch(
    /^\/seed-assets\/openverse-[\w-]+\.webp$/,
  );
});
