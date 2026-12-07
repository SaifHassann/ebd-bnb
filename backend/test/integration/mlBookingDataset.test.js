import { afterAll, beforeAll, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { MlBookingRecord } from '../../models/MlBookingRecord.js';
import {
  generateSyntheticMlBookings,
  ML_BOOKING_DATASET_KEY,
} from '../../seed/mlBookingDataset.js';
import { seedMlBookingRecords } from '../../services/mlBookingSeedService.js';

let memory;

beforeAll(async () => {
  memory = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(memory.getUri(), { autoIndex: false, autoCreate: false });
});

afterAll(async () => {
  await mongoose.disconnect();
  await memory?.stop();
});

it('upserts 2,000 ML records idempotently without modifying marketplace bookings', async () => {
  await mongoose.connection
    .collection('bookings')
    .insertOne({ code: 'PRESERVE-MARKETPLACE-BOOKING' });
  const records = generateSyntheticMlBookings();

  const first = await seedMlBookingRecords(records);
  const second = await seedMlBookingRecords(records);

  expect(first).toMatchObject({ attempted: 2000, inserted: 2000, modified: 0, total: 2000 });
  expect(second).toMatchObject({ attempted: 2000, inserted: 0, modified: 2000, total: 2000 });
  expect(await MlBookingRecord.countDocuments({ datasetKey: ML_BOOKING_DATASET_KEY })).toBe(2000);
  expect(
    await mongoose.connection
      .collection('bookings')
      .findOne({ code: 'PRESERVE-MARKETPLACE-BOOKING' }),
  ).not.toBeNull();
});
