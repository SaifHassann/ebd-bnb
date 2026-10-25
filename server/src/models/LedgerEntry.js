import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    type: { type: String, enum: ['earning', 'adjustment'], required: true },
    key: { type: String, required: true },
    amount: { type: Number, required: true, validate: Number.isSafeInteger },
    currency: { type: String, required: true },
    status: { type: String, enum: ['pending', 'available', 'paid_out'], required: true },
    availableAt: { type: Date, required: true },
    payoutDueAt: { type: Date, required: true },
    paidOutAt: Date,
  },
  modelOptions,
);
schema.index({ hostId: 1, status: 1 });
schema.index({ bookingId: 1, key: 1 }, { unique: true });
export const LedgerEntry = model('LedgerEntry', schema);
