import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const rating = { type: Number, min: 1, max: 5 };
const schema = new Schema(
  {
    moderationReportId: { type: Schema.Types.ObjectId, select: false },
    bookingId: ref('Booking'),
    listingId: ref('Listing'),
    authorId: ref('User'),
    subjectUserId: ref('User'),
    direction: { type: String, enum: ['guest_to_listing', 'host_to_guest'], required: true },
    ratings: {
      overall: { ...rating, required: true },
      cleanliness: rating,
      accuracy: rating,
      checkIn: rating,
      communication: rating,
      location: rating,
      value: rating,
    },
    comment: { type: String, required: true, minlength: 20, maxlength: 1000 },
    hostResponse: { text: String, at: Date },
    publishedAt: Date,
    hiddenAt: Date,
  },
  modelOptions,
);
schema.index({ bookingId: 1, direction: 1 }, { unique: true });
schema.index({ listingId: 1, publishedAt: 1 });
schema.index({ subjectUserId: 1, publishedAt: 1 });
export const Review = model('Review', schema);
