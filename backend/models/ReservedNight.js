import { Schema, model } from 'mongoose';
import { modelOptions, dateOnly } from './modelFields.js';
const schema = new Schema(
  {
    listingId: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
    date: dateOnly,
    kind: { type: String, enum: ['booking', 'hold', 'block'], required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking' },
    expiresAt: Date,
    attemptId: String,
  },
  modelOptions,
);
schema.index({ listingId: 1, date: 1 }, { unique: true });
schema.index({ bookingId: 1 });
// Not a TTL: expiry reconciliation must transition bookings before releasing inventory.
schema.index({ expiresAt: 1 });
export const ReservedNight = model('ReservedNight', schema);
