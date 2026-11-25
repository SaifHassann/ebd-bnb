import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['verify_email', 'reset_password', 'login_2fa'], required: true },
    tokenHash: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    usedAt: Date,
    attempts: { type: Number, default: 0 },
  },
  modelOptions,
);
schema.index({ tokenHash: 1 }, { unique: true });
schema.index({ userId: 1, type: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const AuthToken = model('AuthToken', schema);
