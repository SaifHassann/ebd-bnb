import { MlBookingRecord } from '../models/MlBookingRecord.js';
import {
  ML_BOOKING_DATASET_KEY,
  ML_BOOKING_RECORD_COUNT,
  generateSyntheticMlBookings,
} from '../seed/mlBookingDataset.js';

const batchSize = 400;

/** Upsert only this named dataset; never delete marketplace or unrelated data. */
export async function seedMlBookingRecords(records = generateSyntheticMlBookings()) {
  if (!Array.isArray(records) || records.length < 1500)
    throw new RangeError('The ML booking seed must contain at least 1,500 records');

  await MlBookingRecord.createIndexes();
  let inserted = 0;
  let modified = 0;
  for (let offset = 0; offset < records.length; offset += batchSize) {
    const batch = records.slice(offset, offset + batchSize);
    const result = await MlBookingRecord.bulkWrite(
      batch.map((record) => ({
        updateOne: {
          filter: { datasetKey: ML_BOOKING_DATASET_KEY, bookingId: record.bookingId },
          update: { $set: record },
          upsert: true,
        },
      })),
      { ordered: true },
    );
    inserted += result.upsertedCount;
    modified += result.modifiedCount;
  }

  const total = await MlBookingRecord.countDocuments({ datasetKey: ML_BOOKING_DATASET_KEY });
  if (total < ML_BOOKING_RECORD_COUNT)
    throw new Error('The ML booking dataset count is below the required 1,500 records');
  return { attempted: records.length, inserted, modified, total };
}
