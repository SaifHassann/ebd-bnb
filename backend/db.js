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
      memory = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
      uri = memory.getUri();
    }
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      // The disposable seed builds indexes explicitly after dropping the database.
      // Automatic builds before that drop duplicate work and race the seed's builds.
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
