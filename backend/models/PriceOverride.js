import { Schema, model } from 'mongoose';
import { modelOptions, dateOnly, cents } from './modelFields.js';
const schema = new Schema(
  {
    listingId: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
    date: dateOnly,
    price: { ...cents, required: true },
  },
  modelOptions,
);
schema.index({ listingId: 1, date: 1 }, { unique: true });
export const PriceOverride = model('PriceOverride', schema);
