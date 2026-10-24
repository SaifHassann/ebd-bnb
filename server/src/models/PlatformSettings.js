import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const bps = { type: Number, required: true, min: 0, max: 10000, validate: Number.isInteger };
const schema = new Schema(
  {
    approvalRequired: { type: Boolean, default: false },
    key: { type: String, enum: ['platform'], required: true, unique: true },
    fees: { guestBps: bps, hostBps: bps, taxBps: bps },
    announcement: { enabled: Boolean, text: { type: String, maxlength: 500 } },
  },
  modelOptions,
);
export const PlatformSettings = model('PlatformSettings', schema);
