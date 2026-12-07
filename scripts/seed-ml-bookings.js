import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { generateSyntheticMlBookings } from '../backend/seed/mlBookingDataset.js';
import { seedMlBookingRecords } from '../backend/services/mlBookingSeedService.js';

dotenv.config({ path: fileURLToPath(new URL('../backend/.env', import.meta.url)), quiet: true });
mongoose.set('sanitizeFilter', true);

const records = generateSyntheticMlBookings();
if (process.argv.includes('--dry-run')) {
  const cancelled = records.filter((record) => record.isCancelled).length;
  console.log(
    'Dry run: ' +
      records.length +
      ' synthetic records; ' +
      cancelled +
      ' cancellation labels; no database write.',
  );
  process.exit(0);
}

const uri = process.env.MONGODB_URI;
if (!uri) {
  console.error('MONGODB_URI is empty in backend/.env; no database was written.');
  process.exit(1);
}

let closeError;
try {
  const databaseUrl = new URL(uri);
  const host = databaseUrl.hostname;
  const database = databaseUrl.pathname.replace(/^\//, '').split('/')[0] || '(default)';
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const result = await seedMlBookingRecords(records);
  console.log(
    'Upserted dataset ebdnb-synthetic-bookings-v1 into ml_booking_records at ' +
      host +
      '/' +
      database +
      ': ' +
      result.total +
      ' records (' +
      result.inserted +
      ' inserted, ' +
      result.modified +
      ' updated).',
  );
} catch {
  console.error('ML booking seed failed; check the MongoDB host, database name, and access rules.');
  process.exitCode = 1;
} finally {
  try {
    await mongoose.disconnect();
  } catch {
    closeError = true;
  }
}

if (closeError) process.exitCode = 1;
