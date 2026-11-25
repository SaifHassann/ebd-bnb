import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    listingIds: [{ type: Schema.Types.ObjectId, ref: 'Listing' }],
  },
  modelOptions,
);
schema.index({ userId: 1 });
export const Wishlist = model('Wishlist', schema);
