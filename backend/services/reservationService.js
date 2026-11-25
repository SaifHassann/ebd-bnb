import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { nightRange } from '@ebd/shared';
import { ReservedNight } from '../models/ReservedNight.js';
import { AppError } from '../utils/AppError.js';

export async function reserveNights(
  { listingId, bookingId, checkIn, checkOut, kind = 'hold', expiresAt },
  session = null,
) {
  const attemptId = randomUUID();
  const documents = nightRange(checkIn, checkOut).map((date) => ({
    listingId,
    bookingId,
    date,
    kind,
    attemptId,
    ...(expiresAt ? { expiresAt } : {}),
  }));
  try {
    await ReservedNight.insertMany(documents, { ordered: true, session });
  } catch (error) {
    // A transaction abort rolls back all writes. Standalone insertion can leave an ordered prefix.
    if (!session) await ReservedNight.deleteMany({ attemptId });
    if (error.code === 11000)
      throw new AppError(409, 'DATES_UNAVAILABLE', 'Some of these nights were just reserved');
    throw error;
  }
  return attemptId;
}

export async function confirmNights(bookingId, session) {
  return ReservedNight.updateMany(
    { bookingId, kind: 'hold' },
    { $set: { kind: 'booking' }, $unset: { expiresAt: 1 } },
    { session },
  );
}

export async function releaseNights(bookingId, session, expiredAt, { fromDate } = {}) {
  const filter = { bookingId };
  if (fromDate) filter.date = mongoose.trusted({ $gte: fromDate });
  if (expiredAt) {
    filter.kind = 'hold';
    filter.expiresAt = mongoose.trusted({ $lte: expiredAt });
  }
  return ReservedNight.deleteMany(filter, { session });
}
