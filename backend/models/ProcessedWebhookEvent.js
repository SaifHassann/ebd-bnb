import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    provider: { type: String, enum: ['simulated', 'stripe'], required: true },
  },
  modelOptions,
);
export const ProcessedWebhookEvent = model('ProcessedWebhookEvent', schema);

// The simulated provider records its decision before webhook-style effects are applied.
// No submitted card data belongs in this receipt.
const receipt = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    externalId: String,
    type: { type: String, enum: ['succeeded', 'failed'], required: true },
    amount: Number,
    currency: String,
    method: String,
  },
  modelOptions,
);
receipt.index({ bookingId: 1, type: -1 });
export const SimulatedPaymentReceipt = model('SimulatedPaymentReceipt', receipt);
