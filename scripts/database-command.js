import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { parseEnv, EnvironmentError } from '../backend/config/env.js';
import { createLogger } from '../backend/config/logger.js';
import { connectDatabase } from '../backend/db.js';
import { promoteAdmin } from '../backend/services/adminService.js';
import { AppError } from '../backend/utils/AppError.js';

// Production commands use explicit operator configuration, never inherited dev .env keys.
if (process.env.NODE_ENV !== 'production')
  dotenv.config({ path: fileURLToPath(new URL('../backend/.env', import.meta.url)), quiet: true });
let close;
try {
  const [command, ...args] = process.argv.slice(2);
  const force = command === 'seed' && args.includes('--force');
  const email = command === 'make-admin' ? args[0] : undefined;
  if (
    !['seed', 'make-admin'].includes(command) ||
    (command === 'seed' && (args.length > 1 || (args.length === 1 && !force))) ||
    (command === 'make-admin' && (!email || args.length !== 1))
  )
    throw new Error('Usage: npm run seed [-- --force] OR npm run make-admin -- <email>');
  if (!process.env.MONGODB_URI)
    throw new Error('MONGODB_URI is required; this command never creates a disposable database.');
  const env = parseEnv(process.env);
  close = await connectDatabase(env, createLogger(env));
  if (command === 'seed') {
    const { seedDatabase } = await import('../backend/services/seedService.js');
    console.warn(
      'Seed targets the database selected by MONGODB_URI; non-seed users are protected unless --force is supplied.',
    );
    const counts = await seedDatabase({
      privacySecret: env.LOCATION_PRIVACY_SECRET,
      production:
        env.NODE_ENV === 'production' ||
        !['localhost', '127.0.0.1', '::1', '[::1]'].includes(mongoose.connection.host),
      adminPassword: env.SEED_ADMIN_PASSWORD,
      cloudinaryUrl: env.CLOUDINARY_URL,
      force,
      secureDemoKey: env.NODE_ENV !== 'production' ? env.TWO_FACTOR_ENCRYPTION_KEY : undefined,
      currency: env.CURRENCY,
      fees: {
        guestBps: env.SERVICE_FEE_GUEST_BPS,
        hostBps: env.SERVICE_FEE_HOST_BPS,
        taxBps: env.TAX_BPS,
      },
    });
    console.log(`Seeded ${counts.users} users and ${counts.listings} listings.`);
  } else {
    await promoteAdmin(email);
    console.log('Admin role granted.');
  }
} catch (error) {
  console.error(
    error instanceof AppError ||
      error instanceof EnvironmentError ||
      error.message.startsWith('Usage:') ||
      error.message.startsWith('MONGODB_URI is required')
      ? error.message
      : 'Database command failed; check connectivity and configuration.',
  );
  process.exitCode = 1;
} finally {
  await close?.();
}
