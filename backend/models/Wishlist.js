import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    shareTokenHash: { type: String, select: false },
    sharingEnabled: { type: Boolean, default: false },
    listingIds: [{ type: Schema.Types.ObjectId, ref: 'Listing' }],
  },
  modelOptions,
);
schema.index({ userId: 1 });
schema.index({ shareTokenHash: 1 }, { unique: true, sparse: true });
export const Wishlist = model('Wishlist', schema);
