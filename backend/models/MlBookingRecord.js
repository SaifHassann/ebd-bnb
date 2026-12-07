import { Schema, model } from 'mongoose';
import { BOOKING_STATUSES, CANCELLATION_POLICIES, PROPERTY_TYPES, ROOM_TYPES } from '@ebd/shared';
import { modelOptions, dateOnly } from './modelFields.js';
import { ML_BOOKING_DATASET_KEY, ML_BOOKING_DATASET_VERSION } from '../seed/mlBookingDataset.js';

const integer = { type: Number, min: 0, validate: Number.isSafeInteger };
const schema = new Schema(
  {
    datasetKey: {
      type: String,
      enum: [ML_BOOKING_DATASET_KEY],
      default: ML_BOOKING_DATASET_KEY,
      required: true,
    },
    datasetVersion: {
      type: Number,
      enum: [ML_BOOKING_DATASET_VERSION],
      default: ML_BOOKING_DATASET_VERSION,
      required: true,
    },
    sourceType: { type: String, enum: ['synthetic'], default: 'synthetic', required: true },
    bookingId: { type: String, required: true },
    guestProfileId: { type: String, required: true },
    listingProfileId: { type: String, required: true },
    type: { type: String, enum: ['instant', 'request'], required: true },
    status: { type: String, enum: BOOKING_STATUSES, required: true },
    bookingCreatedAt: { type: Date, required: true },
    checkIn: dateOnly,
    checkOut: dateOnly,
    leadTimeDays: integer,
    checkInMonth: { ...integer, min: 1, max: 12 },
    checkInDayOfWeek: { ...integer, max: 6 },
    nights: { type: Number, required: true, min: 1, max: 366, validate: Number.isSafeInteger },
    adults: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    children: integer,
    infants: integer,
    pets: integer,
    guestCount: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    city: { type: String, required: true },
    region: { type: String, required: true },
    country: { type: String, required: true },
    propertyType: { type: String, enum: PROPERTY_TYPES, required: true },
    roomType: { type: String, enum: ROOM_TYPES, required: true },
    listingCapacity: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
    listingRatingAvg: { type: Number, required: true, min: 0, max: 5 },
    listingReviewCount: integer,
    hostSuperhost: { type: Boolean, required: true },
    cancellationPolicy: { type: String, enum: CANCELLATION_POLICIES, required: true },
    instantBook: { type: Boolean, required: true },
    petsAllowed: { type: Boolean, required: true },
    pricePerNightCents: integer,
    weekendPriceCents: integer,
    cleaningFeeCents: integer,
    weeklyDiscountBps: { ...integer, max: 10000 },
    monthlyDiscountBps: { ...integer, max: 10000 },
    earlyBirdDays: { ...integer, min: 1 },
    earlyBirdDiscountBps: { ...integer, max: 10000 },
    lastMinuteDays: { ...integer, min: 1 },
    lastMinuteDiscountBps: { ...integer, max: 10000 },
    discountBps: { ...integer, max: 10000 },
    currency: { type: String, required: true, match: /^[A-Z]{3}$/ },
    previousBookings: integer,
    previousCancellations: integer,
    previousCompletedStays: integer,
    daysSinceLastBooking: { type: Number, min: 1, validate: Number.isSafeInteger, default: null },
    isRepeatGuest: { type: Boolean, required: true },
    numberSpecialRequests: integer,
    totalPriceCents: integer,
    isCancelled: { type: Boolean, required: true },
    cancellationActor: { type: String, enum: ['guest', 'host', null], default: null },
    cancellationReason: {
      type: String,
      enum: [
        'guest_plan_change',
        'travel_disruption',
        'price_change',
        'host_unavailable',
        'property_issue',
        'other',
        null,
      ],
      default: null,
    },
  },
  { ...modelOptions, collection: 'ml_booking_records', versionKey: false },
);

schema.index({ datasetKey: 1, bookingId: 1 }, { unique: true });
schema.index({ datasetKey: 1, guestProfileId: 1 });
schema.index({ datasetKey: 1, status: 1 });
export const MlBookingRecord = model('MlBookingRecord', schema);
