import { Schema, model } from 'mongoose';
import {
  LISTING_STATUSES,
  PROPERTY_TYPES,
  ROOM_TYPES,
  CATEGORIES,
  AMENITY_GROUPS,
  CANCELLATION_POLICIES,
} from '@ebd/shared';
import { modelOptions, pointSchema, cents } from './modelFields.js';

const listingSchema = new Schema(
  {
    moderationReportId: { type: Schema.Types.ObjectId, select: false },
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: LISTING_STATUSES, default: 'draft' },
    title: { type: String, maxlength: 50, trim: true },
    description: { type: String, maxlength: 500 },
    propertyType: { type: String, enum: PROPERTY_TYPES },
    roomType: { type: String, enum: ROOM_TYPES },
    categories: {
      type: [{ type: String, enum: CATEGORIES }],
      validate: (value) => value.length <= 3,
    },
    capacity: {
      guests: { type: Number, min: 1, max: 16 },
      bedrooms: { type: Number, min: 0 },
      beds: { type: Number, min: 1 },
      bathrooms: { type: Number, min: 0 },
    },
    amenities: [{ type: String, enum: Object.values(AMENITY_GROUPS).flat() }],
    address: { line1: String, city: String, region: String, country: String, postalCode: String },
    neighbourhood: String,
    location: { type: pointSchema, select: false },
    publicLocation: pointSchema,
    timezone: {
      type: String,
      validate: (value) => {
        try {
          new Intl.DateTimeFormat('en', { timeZone: value });
          return true;
        } catch {
          return false;
        }
      },
    },
    photos: [
      {
        url: String,
        publicId: String,
        widths: { type: Map, of: String },
        caption: String,
        order: Number,
      },
    ],
    pricing: {
      pricePerNight: cents,
      weekendPrice: cents,
      cleaningFee: { ...cents, default: 0 },
      earlyBirdDays: { type: Number, min: 0, max: 366, default: 30 },
      earlyBirdDiscountBps: { type: Number, min: 0, max: 10000, default: 0 },
      lastMinuteDays: { type: Number, min: 0, max: 366, default: 3 },
      lastMinuteDiscountBps: { type: Number, min: 0, max: 10000, default: 0 },
      weeklyDiscountBps: { type: Number, min: 0, max: 10000, default: 0 },
      monthlyDiscountBps: { type: Number, min: 0, max: 10000, default: 0 },
    },
    settings: {
      instantBook: { type: Boolean, default: true },
      minNights: { type: Number, min: 1, default: 1 },
      maxNights: { type: Number, min: 1, max: 366, default: 90 },
      advanceNoticeDays: { type: Number, min: 0, max: 7, default: 0 },
      bookingWindowMonths: { type: Number, enum: [3, 6, 12], default: 12 },
      checkInFrom: { type: String, default: '15:00' },
      checkInTo: { type: String, default: '22:00' },
      checkOut: { type: String, default: '11:00' },
      cancellationPolicy: { type: String, enum: CANCELLATION_POLICIES, default: 'flexible' },
    },
    houseRules: {
      pets: Boolean,
      smoking: Boolean,
      events: Boolean,
      quietHours: String,
      additional: String,
    },
    safety: {
      smokeAlarm: Boolean,
      carbonMonoxideAlarm: Boolean,
      exteriorCamera: Boolean,
      cameraDetails: String,
    },
    checkInInstructions: { type: String, select: false },
    ratingSummary: {
      avg: { type: Number, default: 0 },
      count: { type: Number, default: 0 },
      categories: { type: Map, of: Number },
    },
    publishedAt: Date,
    reviewFeedback: String,
    calendarTokenHash: { type: String, select: false },
    suspendedReason: { type: String, select: false },
    priorStatus: { type: String, enum: LISTING_STATUSES },
    deletedAt: Date,
    reservationRevision: { type: Number, default: 0 },
    guidebook: {
      type: new Schema(
        { wifiName: String, wifiPassword: String, houseManual: String, recommendations: String },
        { _id: false },
      ),
      select: false,
    },
  },
  modelOptions,
);
listingSchema.index({ hostId: 1 });
listingSchema.index({ status: 1 });
listingSchema.index({ publicLocation: '2dsphere' });
listingSchema.index({
  title: 'text',
  'address.city': 'text',
  'address.region': 'text',
  'address.country': 'text',
});
listingSchema.index({ 'pricing.pricePerNight': 1 });
listingSchema.index({ 'ratingSummary.avg': 1 });
export const Listing = model('Listing', listingSchema);
