import { Schema, model } from 'mongoose';
import { now } from '../utils/clock.js';
const schema = new Schema({
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, immutable: true },
  action: { type: String, required: true, immutable: true },
  targetType: {
    type: String,
    enum: ['user', 'listing', 'settings', 'booking', 'report', 'review', 'message'],
    required: true,
    immutable: true,
  },
  targetId: { type: String, required: true, immutable: true },
  reason: { type: String, required: true, immutable: true },
  before: { type: Schema.Types.Mixed, immutable: true },
  after: { type: Schema.Types.Mixed, immutable: true },
  createdAt: { type: Date, default: now, immutable: true },
});
schema.index({ createdAt: -1, _id: -1 });
schema.index({ targetType: 1, targetId: 1, createdAt: -1 });
export const AuditLog = model('AuditLog', schema);
