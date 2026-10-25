import mongoose from 'mongoose';
import { LedgerEntry } from '../models/LedgerEntry.js';
import { now } from '../utils/clock.js';
export async function recordLedgerEntry(booking, type, amount, key, session) {
  const checkIn = new Date(booking.bookedTerms.scheduledCheckInAt).getTime();
  const availableAt = new Date(checkIn + 24 * 3600000);
  const payoutDueAt = new Date(checkIn + 72 * 3600000);
  return LedgerEntry.findOneAndUpdate(
    { bookingId: booking._id, key },
    {
      $setOnInsert: {
        hostId: booking.hostId,
        type,
        amount,
        currency: booking.priceSnapshot.currency,
        status: availableAt <= now() ? 'available' : 'pending',
        availableAt,
        payoutDueAt,
      },
    },
    { upsert: true, returnDocument: 'after', session },
  );
}
export async function reconcileLedger(filter = {}, session = null) {
  await LedgerEntry.updateMany(
    { ...filter, status: 'pending', availableAt: mongoose.trusted({ $lte: now() }) },
    { $set: { status: 'available' } },
    { session },
  );
  await LedgerEntry.updateMany(
    { ...filter, status: 'available', payoutDueAt: mongoose.trusted({ $lte: now() }) },
    { $set: { status: 'paid_out', paidOutAt: now() } },
    { session },
  );
}
export async function bookingLedger(id) {
  await reconcileLedger({ bookingId: id });
  return LedgerEntry.find({ bookingId: id }).sort({ createdAt: 1 }).select('-__v -key').lean();
}
