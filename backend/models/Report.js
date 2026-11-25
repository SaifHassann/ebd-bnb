import { Schema, model } from 'mongoose';
import { REPORT_REASONS } from '@ebd/shared';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    targetType: { type: String, enum: ['listing', 'user', 'review', 'message'], required: true },
    targetId: { type: Schema.Types.ObjectId, required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking' },
    reason: { type: String, enum: REPORT_REASONS, required: true },
    details: { type: String, required: true, maxlength: 2000 },
    status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open' },
    resolutionNote: String,
    handledBy: { type: Schema.Types.ObjectId, ref: 'User' },
    handledAt: Date,
    moderation: {
      type: new Schema(
        {
          active: Boolean,
          before: Schema.Types.Mixed,
          after: Schema.Types.Mixed,
          at: Date,
          by: Schema.Types.ObjectId,
          reason: String,
        },
        { _id: false },
      ),
    },
  },
  modelOptions,
);
schema.index({ status: 1, createdAt: -1 });
schema.index({ reporterId: 1, createdAt: -1 });
export const Report = model('Report', schema);
