import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';

const userSchema = new Schema(
  {
    firstName: { type: String, required: true, trim: true, maxlength: 100 },
    lastName: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true },
    emailVerifiedAt: Date,
    passwordHash: { type: String, select: false },
    googleId: { type: String, select: false },
    avatar: { url: String, publicId: String },
    bio: { type: String, maxlength: 500, default: '' },
    languages: [String],
    homeCity: String,
    roles: { type: [{ type: String, enum: ['guest', 'host', 'admin'] }], default: ['guest'] },
    status: { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active' },
    failedLogins: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    twoFactor: {
      type: new Schema(
        { enabled: Boolean, secretEnc: String, backupCodeHashes: [String] },
        { _id: false },
      ),
      select: false,
    },
    notificationPrefs: {
      booking: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      reviews: { type: Boolean, default: true },
    },
    hostStats: {
      superhost: { type: Boolean, default: false },
      responseRate: Number,
      cancellationCount: { type: Number, default: 0 },
      lastComputedAt: Date,
    },
  },
  {
    ...modelOptions,
    toJSON: {
      transform: (_doc, value) =>
        Object.fromEntries(
          [
            '_id',
            'firstName',
            'lastName',
            'email',
            'emailVerifiedAt',
            'avatar',
            'bio',
            'languages',
            'homeCity',
            'roles',
            'status',
            'notificationPrefs',
            'hostStats',
            'createdAt',
            'updatedAt',
          ]
            .filter((key) => value[key] !== undefined)
            .map((key) => [key, value[key]]),
        ),
    },
  },
);
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ googleId: 1 }, { unique: true, sparse: true });
export const User = model('User', userSchema);
