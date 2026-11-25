import { Schema, model } from 'mongoose';
import { BOOKING_STATUSES, CANCELLATION_POLICIES } from '@ebd/shared';
import { modelOptions, dateOnly, cents, pointSchema } from './modelFields.js';
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const money = { ...cents, required: true };
const priceSnapshot = new Schema(
  {
    nights: { type: Number, required: true, min: 1 },
    perNight: [{ _id: false, date: dateOnly, price: money }],
    accommodation: money,
    lengthDiscount: money,
    promotion: {
      type: new Schema(
        {
          kind: { type: String, enum: ['early_bird', 'last_minute'], required: true },
          bps: { type: Number, min: 0, max: 10000, required: true },
          thresholdDays: Number,
          leadDays: Number,
          asOfDate: dateOnly,
          amount: money,
        },
        { _id: false },
      ),
      default: undefined,
    },
    discounted: money,
    cleaningFee: money,
    guestServiceFee: money,
    taxes: money,
    total: money,
    hostServiceFee: money,
    hostPayout: money,
    currency: { type: String, required: true, match: /^[A-Z]{3}$/ },
    fees: { guestBps: Number, hostBps: Number, taxBps: Number },
  },
  { _id: false },
);
const bookedTerms = new Schema(
  {
    title: { type: String, required: true },
    photos: [String],
    address: { line1: String, city: String, region: String, country: String, postalCode: String },
    // Build fresh paths: cloning leaves separate cached positional schema types.
    location: new Schema(pointSchema.obj, { _id: false }),
    timezone: { type: String, required: true },
    checkInFrom: String,
    checkInTo: String,
    checkOut: String,
    scheduledCheckInAt: { type: Date, required: true },
    scheduledCheckOutAt: { type: Date, required: true },
  },
  { _id: false },
);
function immutablePath(type) {
  // Query casting reads options.immutable; document setters use $immutable.
  type.options.immutable = true;
  type.immutable(true);
  // Dotted updates resolve nested schemas and array elements independently of their parents.
  type.schema?.eachPath((_path, child) => immutablePath(child));
  const element = type.getEmbeddedSchemaType();
  if (element) immutablePath(element);
}
for (const snapshot of [priceSnapshot, bookedTerms])
  snapshot.eachPath((_path, type) => immutablePath(type));
const schema = new Schema(
  {
    code: { type: String, required: true },
    listingId: ref('Listing'),
    guestId: ref('User'),
    hostId: ref('User'),
    type: { type: String, enum: ['instant', 'request'], required: true },
    status: { type: String, enum: BOOKING_STATUSES, required: true },
    revision: { type: Number, default: 0 },
    checkIn: dateOnly,
    checkOut: dateOnly,
    nights: { type: Number, required: true, min: 1, max: 366 },
    guests: {
      adults: { type: Number, min: 1, required: true },
      children: { type: Number, min: 0, default: 0 },
      infants: { type: Number, min: 0, default: 0 },
      pets: { type: Number, min: 0, default: 0 },
    },
    priceSnapshot: { type: priceSnapshot, required: true, immutable: true },
    policySnapshot: { type: String, enum: CANCELLATION_POLICIES, required: true, immutable: true },
    bookedTerms: { type: bookedTerms, required: true, immutable: true },
    messageToHost: { type: String, maxlength: 2000 },
    holdExpiresAt: Date,
    requestExpiresAt: Date,
    idempotencyKey: String,
    requestHash: String,
    payment: {
      provider: { type: String, enum: ['simulated', 'stripe'] },
      externalId: String,
      status: {
        type: String,
        enum: ['pending', 'succeeded', 'failed', 'refunded', 'partially_refunded'],
      },
      paidAt: Date,
      method: String,
      idempotencyKey: String,
      requestHash: String,
      clientSecret: { type: String, select: false },
    },
    refunds: [
      {
        amount: money,
        at: Date,
        externalId: String,
        reason: String,
        status: String,
        hostAdjustment: Number,
        key: String,
      },
    ],
    cancellation: {
      by: { type: Schema.Types.ObjectId, ref: 'User' },
      at: Date,
      reason: String,
      refundAmount: cents,
    },
    statusHistory: [
      {
        _id: false,
        status: { type: String, enum: BOOKING_STATUSES, required: true },
        at: { type: Date, required: true },
        by: { type: Schema.Types.ObjectId, ref: 'User' },
        reason: String,
      },
    ],
    reviewWindowClosesAt: Date,
    reviewRemindersSent: { type: [String], select: false, default: undefined },
  },
  modelOptions,
);
schema.index({ code: 1 }, { unique: true });
schema.index({ guestId: 1, checkIn: 1 });
schema.index({ hostId: 1, checkIn: 1 });
schema.index({ listingId: 1, status: 1 });
schema.index({ status: 1 });
schema.index({ 'payment.provider': 1, 'payment.status': 1 });
schema.index({ 'refunds.status': 1 });
schema.index({ status: 1, reviewWindowClosesAt: 1 });
schema.index(
  { guestId: 1, idempotencyKey: 1 },
  { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } },
);
export const Booking = model('Booking', schema);
