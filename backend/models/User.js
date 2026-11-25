import { Schema, model } from 'mongoose';
import { selfUser } from '../utils/userDto.js';
import { modelOptions } from './modelFields.js';

const userSchema = new Schema(
  {
    moderationReportId: { type: Schema.Types.ObjectId, select: false },
    firstName: { type: String, required: true, trim: true, maxlength: 100 },
    lastName: { type: String, trim: true, maxlength: 100, default: '' },
    email: { type: String, required: true, lowercase: true, trim: true },
    emailVerifiedAt: Date,
    password: { type: String, select: false },
    knownDevices: { type: [String], select: false, default: undefined },
    googleId: { type: String, select: false },
    avatar: { url: String, publicId: String },
    bio: { type: String, maxlength: 500, default: '' },
    languages: [String],
    homeCity: String,
    roles: { type: [{ type: String, enum: ['guest', 'host', 'admin'] }], default: ['guest'] },
    status: { type: String, enum: ['active', 'suspended', 'deleted'], default: 'active' },
    preferredMode: { type: String, enum: ['traveling', 'hosting'], default: 'traveling' },
    modeChosenAt: Date,
    suspendedReason: { type: String, select: false },
    failedLogins: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, select: false },
    verificationLastSentAt: { type: Date, select: false },
    verificationWindowAt: { type: Date, select: false },
    verificationSendCount: { type: Number, default: 0, select: false },
    twoFactor: {
      type: new Schema(
        {
          enabled: Boolean,
          secretEnc: String,
          backupCodeHashes: [String],
          pendingSecretEnc: String,
          pendingExpiresAt: Date,
        },
        { _id: false },
      ),
      select: false,
    },
    notificationPrefs: {
      booking: { type: Boolean, default: true },
      messages: { type: Boolean, default: true },
      reviews: { type: Boolean, default: true },
    },
    payoutPreferences: {
      type: new Schema(
        {
          method: { type: String, enum: ['demo_wallet', 'demo_transfer'] },
          schedule: { type: String, enum: ['daily', 'weekly', 'monthly'] },
        },
        { _id: false },
      ),
      select: false,
    },
    hostStats: {
      completedStays: Number,
      reviewCount: Number,
      averageRating: { type: Number, default: null },
      eligibleRequests: Number,
      answeredRequests: Number,
      confirmedReservations: Number,
      cancellationRate: { type: Number, default: null },
      windowFrom: Date,
      superhost: { type: Boolean, default: false },
      responseRate: Number,
      cancellationCount: { type: Number, default: 0 },
      lastComputedAt: Date,
    },
  },
  {
    ...modelOptions,
    toJSON: {
      transform: (_doc, value) => selfUser(value),
    },
  },
);
userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ googleId: 1 }, { unique: true, sparse: true });
export const User = model('User', userSchema);
