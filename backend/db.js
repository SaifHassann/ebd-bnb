import mongoose from 'mongoose';
import { migrateLegacyPasswords } from './services/passwordMigration.js';

mongoose.set('sanitizeFilter', true);
export async function connectDatabase(env, logger) {
  let memory;
  try {
    let uri = env.MONGODB_URI;
    if (!uri) {
      if (env.NODE_ENV === 'production') throw new Error('MONGODB_URI is required in production');
      logger.warn(
        'DEVELOPMENT ONLY: disposable in-memory MongoDB replica set. Data is lost on exit. Loading demo seed data.',
      );
      const { MongoMemoryReplSet } = await import('mongodb-memory-server');
      // The launcher shuts MongoDB down after HTTP. A group SIGTERM must leave that order intact.
      memory = await MongoMemoryReplSet.create({
        replSet: { count: 1, spawn: { detached: process.platform !== 'win32' } },
      });
      uri = memory.getUri();
    }
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      // The seed builds indexes explicitly on disposable databases.
      // Automatic builds would duplicate that work and race its first writes.
      ...(memory ? { autoIndex: false, autoCreate: false } : {}),
    });
    if (!memory) await migrateLegacyPasswords();
    if (memory) {
      const { seedDatabase, demoBanner } = await import('./services/seedService.js');
      await seedDatabase({
        privacySecret: env.LOCATION_PRIVACY_SECRET,
        secureDemoKey: env.TWO_FACTOR_ENCRYPTION_KEY,
        currency: env.CURRENCY,
        fees: {
          guestBps: env.SERVICE_FEE_GUEST_BPS,
          hostBps: env.SERVICE_FEE_HOST_BPS,
          taxBps: env.TAX_BPS,
        },
      });
      logger.warn(demoBanner({ secure: true }));
    }
    return async () => {
      await mongoose.disconnect();
      await memory?.stop();
    };
  } catch (error) {
    await mongoose.disconnect();
    await memory?.stop();
    throw error;
  }
}
