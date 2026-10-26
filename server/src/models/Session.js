import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true },
    userAgent: String,
    ip: String,
    lastUsedAt: Date,
    startedAt: Date,
    authenticatedAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
    revokedAt: { type: Date, default: null },
    replacedByHash: String,
  },
  modelOptions,
);
schema.index({ tokenHash: 1 }, { unique: true });
schema.index({ userId: 1 });
schema.index({ familyId: 1, revokedAt: 1, expiresAt: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Session = model('Session', schema);
