import { Schema, model } from 'mongoose';
import { dateOnly } from './modelFields.js';
const schema = new Schema({
  listingId: { type: Schema.Types.ObjectId, required: true },
  date: dateOnly,
  visitorHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
});
schema.index({ listingId: 1, date: 1, visitorHash: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const ListingView = model('ListingView', schema);
const daily = new Schema({
  listingId: { type: Schema.Types.ObjectId, required: true },
  date: dateOnly,
  views: { type: Number, default: 0 },
});
daily.index({ listingId: 1, date: 1 }, { unique: true });
export const ListingStatsDaily = model('ListingStatsDaily', daily);
