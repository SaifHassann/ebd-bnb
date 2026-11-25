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
