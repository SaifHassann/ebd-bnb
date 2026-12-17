# ebdnb

GIU · BINF 503 · Electronic Business Development

## 1. Team

| No. | Name                      | Student ID | Tutorial group | GitHub username |
| --- | ------------------------- | ---------- | -------------- | --------------- |
| 1   | Saifeldin Mohamed Darwish | 16001569   | 3              | SaifHassann     |
| 2   | Youssef Yehia             | 22002544   | 3              | youssef-yehia   |
| 3   | Ali Bekhiet               | 22002458   | 4              | AliBekhiet      |
| 4   | Ahmed Amr                 | 22002452   | 4              | ahmedshahbourr  |
| 5   | Aley Tamer                | 22002457   | 4              | aleytamer79     |
| 6   | Karim Ahmed               | 22002488   | 4              | karimabdelkawy  |

## 2. The idea

ebdnb, branded in the app as ebd bn'b, helps guests book short stays and gives hosts one place to manage their homes. Guests can check actual availability, see the full price before reserving and contact the host. Both sides can track the same reservation from the first inquiry through checkout and review.

## 3.1 The full product

Guests can search homes by destination, dates, price and amenities; compare availability and trip totals; inspect photos, maps, host profiles and reviews; and share listings or wishlists. They can book instantly or request a stay, then manage trips, payments, receipts, cancellations, messages, notifications, account security and privacy, including data export and account deletion. Hosts create and publish listings, manage photos, pricing and promotions, maintain availability calendars, handle reservations, message guests, and track earnings and performance. Administrators moderate listings, users and reports, resolve booking issues, review platform metrics and audit account actions. Responsive guest and host experiences include accessible light and dark themes, while email notices and reminders keep people informed about sign-ins, stays and reviews.

![Explore homes](docs/screenshots/home-desktop.png)

## 3.2 Use cases

| No. | Use case and user action                                                                                            | What the user sees                                                                                                                     | What persists in MongoDB                                                                                  | Owner                     |
| --- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------- |
| 1   | Register with a name, email and password, then log in. Open the verification email to enable hosting and booking.   | The signup screen directs the guest to their inbox. Login opens the account menu. Email confirmation removes the verification banner.  | A User with a bcrypt password hash, hashed verification token and revocable Session records.              | Youssef Yehia             |
| 2   | A verified guest opens Hosting → Listings, creates a listing, adds photos and availability, then publishes it.      | A saved draft resumes in the wizard. The published property appears in Explore, or in the admin approval queue when review is enabled. | The Listing stores its owner, photos, terms, location and status. First publication grants the host role. | Ali Bekhiet               |
| 3   | A guest saves a listing to a wishlist, names the list, opens it and removes the saved home.                         | The heart and Wishlist page reflect the change after reload.                                                                           | A Wishlist stores the owner, title and saved listing IDs. Renames and removals update the same document.  | Ahmed Amr                 |
| 4   | A verified guest chooses available dates, confirms a test payment, opens Trips and cancels an eligible reservation. | Checkout itemizes the price, Trips shows the confirmation and receipt, and cancellation displays the applicable refund.                | Booking, ReservedNight and LedgerEntry records track inventory, payment, refund and cancellation.         | Saifeldin Mohamed Darwish |
| 5   | A guest sends a listing inquiry. The host opens Inbox and replies.                                                  | Both inboxes show the conversation. Opening the thread updates its unread count.                                                       | Conversation and Message records keep participants, messages and read state.                              | Aley Tamer                |
| 6   | After checkout, guest and host submit reviews of the same stay.                                                     | Each sees their own submission. The published reviews appear when both submit or the review window closes.                             | Review records link each author, booking, ratings and publication state.                                  | Karim Ahmed               |

## 4. Who owns what

| No. | Member and GitHub username              | End-to-end responsibility                                                  |
| --- | --------------------------------------- | -------------------------------------------------------------------------- |
| 1   | Youssef Yehia · youssef-yehia           | Registration, login and email verification                                 |
| 2   | Ali Bekhiet · AliBekhiet                | Listing creation and publication                                           |
| 3   | Ahmed Amr · ahmedshahbourr              | Wishlist creation and saved homes                                          |
| 4   | Saifeldin Mohamed Darwish · SaifHassann | Booking, payment and cancellation; cross-use-case integration coordination |
| 5   | Aley Tamer · aleytamer79                | Guest inquiry, host reply and read state                                   |
| 6   | Karim Ahmed · karimabdelkawy            | Guest and host reviews                                                     |

## 5. Data model

Each expandable section contains the schema code from the application, including its indexes and collection relationships. Money uses integer minor units. Stay dates use an inclusive check-in and exclusive checkout. The User serializer returns an allowlisted account view. [Architecture and relationships](docs/ARCHITECTURE.md)

<details>
<summary>User</summary>

[User.js](backend/models/User.js)

```js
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
```

</details>

<details>
<summary>modelFields</summary>

[modelFields.js](backend/models/modelFields.js)

```js
import { Schema } from 'mongoose';
import { dateOnlySchema } from '@ebd/shared';
import { now } from '../utils/clock.js';

export const modelOptions = { timestamps: { currentTime: now } };
export const dateOnly = {
  type: String,
  required: true,
  validate: (value) => dateOnlySchema.safeParse(value).success,
};
export const cents = { type: Number, min: 0, validate: Number.isSafeInteger };
export const pointSchema = new Schema(
  {
    type: { type: String, enum: ['Point'], default: 'Point', required: true },
    coordinates: {
      type: [Number],
      required: true,
      validate: (value) =>
        value.length === 2 &&
        value[0] >= -180 &&
        value[0] <= 180 &&
        value[1] >= -90 &&
        value[1] <= 90,
    },
  },
  { _id: false },
);
```

</details>

<details>
<summary>AdminNote</summary>

[AdminNote.js](backend/models/AdminNote.js)

```js
import { Schema, model } from 'mongoose';
import { now } from '../utils/clock.js';
const schema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, maxlength: 2000 },
  createdAt: { type: Date, default: now },
});
schema.index({ userId: 1, createdAt: -1 });
export const AdminNote = model('AdminNote', schema);
```

</details>

<details>
<summary>AuditLog</summary>

[AuditLog.js](backend/models/AuditLog.js)

```js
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
```

</details>

<details>
<summary>AuthToken</summary>

[AuthToken.js](backend/models/AuthToken.js)

```js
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
```

</details>

<details>
<summary>Booking</summary>

[Booking.js](backend/models/Booking.js)

```js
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
```

</details>

<details>
<summary>Conversation, Message, Notification</summary>

[BookingCommunication.js](backend/models/BookingCommunication.js)

```js
import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
import { NOTIFICATION_TYPES } from '@ebd/shared';
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const conversation = new Schema(
  {
    listingId: ref('Listing'),
    guestId: ref('User'),
    hostId: ref('User'),
    lastMessageAt: Date,
    lastMessagePreview: String,
    unread: { guest: { type: Number, default: 0 }, host: { type: Number, default: 0 } },
    lastMessageEmailAt: { guest: Date, host: Date },
  },
  modelOptions,
);
conversation.index({ listingId: 1, guestId: 1 }, { unique: true });
conversation.index({ guestId: 1, lastMessageAt: -1 });
conversation.index({ hostId: 1, lastMessageAt: -1 });
export const Conversation = model('Conversation', conversation);
const message = new Schema(
  {
    conversationId: ref('Conversation'),
    senderId: { type: Schema.Types.ObjectId, ref: 'User' },
    kind: { type: String, enum: ['text', 'system'], required: true },
    body: { type: String, required: true, maxlength: 2000 },
    readAt: Date,
    hiddenAt: Date,
    moderationReportId: { type: Schema.Types.ObjectId, select: false },
  },
  modelOptions,
);
message.index({ conversationId: 1, createdAt: -1 });
export const Message = model('Message', message);
const notification = new Schema(
  {
    userId: ref('User'),
    type: { type: String, enum: NOTIFICATION_TYPES, required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation' },
    title: String,
    body: String,
    link: String,
    status: String,
    readAt: Date,
  },
  modelOptions,
);
notification.index({ userId: 1, createdAt: -1 });
notification.index({ createdAt: 1 }, { expireAfterSeconds: 180 * 86400 });
export const Notification = model('Notification', notification);
```

</details>

<details>
<summary>DevEmail</summary>

[DevEmail.js](backend/models/DevEmail.js)

```js
import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  { to: String, subject: String, html: String, text: String },
  modelOptions,
);
schema.index({ createdAt: -1 });
export const DevEmail = model('DevEmail', schema);
```

</details>

<details>
<summary>QuickReply, ScheduledMessage</summary>

[HostMessaging.js](backend/models/HostMessaging.js)

```js
import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const reply = new Schema(
  {
    hostId: ref('User'),
    name: { type: String, required: true, maxlength: 80 },
    body: { type: String, required: true, maxlength: 2000 },
  },
  modelOptions,
);
reply.index({ hostId: 1, createdAt: -1 });
export const QuickReply = model('QuickReply', reply);
const scheduled = new Schema(
  {
    hostId: ref('User'),
    bookingId: ref('Booking'),
    quickReplyId: ref('QuickReply'),
    conversationId: ref('Conversation'),
    occurrenceKey: { type: String, required: true, unique: true },
    name: String,
    body: { type: String, required: true, maxlength: 2000 },
    scheduledFor: { type: Date, required: true },
    daysBefore: Number,
    status: {
      type: String,
      enum: ['pending', 'sent', 'cancelled', 'suppressed'],
      default: 'pending',
    },
    sentAt: Date,
    cancelledAt: Date,
    suppressedAt: Date,
    messageId: { type: Schema.Types.ObjectId, ref: 'Message' },
  },
  modelOptions,
);
scheduled.index({ status: 1, scheduledFor: 1 });
scheduled.index({ hostId: 1, status: 1, scheduledFor: 1 });
export const ScheduledMessage = model('ScheduledMessage', scheduled);
```

</details>

<details>
<summary>LedgerEntry</summary>

[LedgerEntry.js](backend/models/LedgerEntry.js)

```js
import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    hostId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    type: { type: String, enum: ['earning', 'adjustment'], required: true },
    key: { type: String, required: true },
    amount: { type: Number, required: true, validate: Number.isSafeInteger },
    currency: { type: String, required: true },
    status: { type: String, enum: ['pending', 'available', 'paid_out'], required: true },
    availableAt: { type: Date, required: true },
    payoutDueAt: { type: Date, required: true },
    paidOutAt: Date,
  },
  modelOptions,
);
schema.index({ hostId: 1, status: 1 });
schema.index({ bookingId: 1, key: 1 }, { unique: true });
export const LedgerEntry = model('LedgerEntry', schema);
```

</details>

<details>
<summary>Listing</summary>

[Listing.js](backend/models/Listing.js)

```js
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
```

</details>

<details>
<summary>ListingView, ListingStatsDaily</summary>

[ListingView.js](backend/models/ListingView.js)

```js
import { Schema, model } from 'mongoose';
import { dateOnly } from './modelFields.js';
const schema = new Schema({
  listingId: { type: Schema.Types.ObjectId, required: true },
  date: dateOnly,
  visitorHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
});
schema.index({ listingId: 1, date: 1, visitorHash: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const ListingView = model('ListingView', schema);
const daily = new Schema({
  listingId: { type: Schema.Types.ObjectId, required: true },
  date: dateOnly,
  views: { type: Number, default: 0 },
});
daily.index({ listingId: 1, date: 1 }, { unique: true });
export const ListingStatsDaily = model('ListingStatsDaily', daily);
```

</details>

<details>
<summary>PlatformSettings</summary>

[PlatformSettings.js](backend/models/PlatformSettings.js)

```js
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
```

</details>

<details>
<summary>PriceOverride</summary>

[PriceOverride.js](backend/models/PriceOverride.js)

```js
import { Schema, model } from 'mongoose';
import { modelOptions, dateOnly, cents } from './modelFields.js';
const schema = new Schema(
  {
    listingId: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
    date: dateOnly,
    price: { ...cents, required: true },
  },
  modelOptions,
);
schema.index({ listingId: 1, date: 1 }, { unique: true });
export const PriceOverride = model('PriceOverride', schema);
```

</details>

<details>
<summary>ProcessedWebhookEvent, SimulatedPaymentReceipt</summary>

[ProcessedWebhookEvent.js](backend/models/ProcessedWebhookEvent.js)

```js
import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    provider: { type: String, enum: ['simulated', 'stripe'], required: true },
  },
  modelOptions,
);
export const ProcessedWebhookEvent = model('ProcessedWebhookEvent', schema);

// The simulated provider records its decision before webhook-style effects are applied.
// No submitted card data belongs in this receipt.
const receipt = new Schema(
  {
    eventId: { type: String, required: true, unique: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    externalId: String,
    type: { type: String, enum: ['succeeded', 'failed'], required: true },
    amount: Number,
    currency: String,
    method: String,
  },
  modelOptions,
);
receipt.index({ bookingId: 1, type: -1 });
export const SimulatedPaymentReceipt = model('SimulatedPaymentReceipt', receipt);
```

</details>

<details>
<summary>Report</summary>

[Report.js](backend/models/Report.js)

```js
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
```

</details>

<details>
<summary>ReservedNight</summary>

[ReservedNight.js](backend/models/ReservedNight.js)

```js
import { Schema, model } from 'mongoose';
import { modelOptions, dateOnly } from './modelFields.js';
const schema = new Schema(
  {
    listingId: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
    date: dateOnly,
    kind: { type: String, enum: ['booking', 'hold', 'block'], required: true },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking' },
    expiresAt: Date,
    attemptId: String,
  },
  modelOptions,
);
schema.index({ listingId: 1, date: 1 }, { unique: true });
schema.index({ bookingId: 1 });
// Not a TTL: expiry reconciliation must transition bookings before releasing inventory.
schema.index({ expiresAt: 1 });
export const ReservedNight = model('ReservedNight', schema);
```

</details>

<details>
<summary>Review</summary>

[Review.js](backend/models/Review.js)

```js
import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const ref = (name) => ({ type: Schema.Types.ObjectId, ref: name, required: true });
const rating = { type: Number, min: 1, max: 5 };
const schema = new Schema(
  {
    moderationReportId: { type: Schema.Types.ObjectId, select: false },
    bookingId: ref('Booking'),
    listingId: ref('Listing'),
    authorId: ref('User'),
    subjectUserId: ref('User'),
    direction: { type: String, enum: ['guest_to_listing', 'host_to_guest'], required: true },
    ratings: {
      overall: { ...rating, required: true },
      cleanliness: rating,
      accuracy: rating,
      checkIn: rating,
      communication: rating,
      location: rating,
      value: rating,
    },
    comment: { type: String, required: true, minlength: 20, maxlength: 1000 },
    hostResponse: { text: String, at: Date },
    publishedAt: Date,
    hiddenAt: Date,
  },
  modelOptions,
);
schema.index({ bookingId: 1, direction: 1 }, { unique: true });
schema.index({ listingId: 1, publishedAt: 1 });
schema.index({ subjectUserId: 1, publishedAt: 1 });
export const Review = model('Review', schema);
```

</details>

<details>
<summary>Session</summary>

[Session.js](backend/models/Session.js)

```js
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
```

</details>

<details>
<summary>Wishlist</summary>

[Wishlist.js](backend/models/Wishlist.js)

```js
import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    shareTokenHash: { type: String, select: false },
    sharingEnabled: { type: Boolean, default: false },
    listingIds: [{ type: Schema.Types.ObjectId, ref: 'Listing' }],
  },
  modelOptions,
);
schema.index({ userId: 1 });
schema.index({ shareTokenHash: 1 }, { unique: true, sparse: true });
export const Wishlist = model('Wishlist', schema);
```

</details>

## 6. Run it locally

Use Node.js 24.15 or newer in the Node 24 series, with npm. Clone the repository into an empty folder. From its root, copy `backend/.env.example` to `backend/.env` and fill in the two blank values. `MONGODB_URI` selects an empty Atlas database, or a local MongoDB replica set. `JWT_SECRET` signs the access tokens and should stay the same across restarts. The optional settings can stay commented.

In the first terminal, starting from the repository root, run

```sh
cd backend
npm install
npm start
```

The API listens on port 3000. Opening `http://localhost:3000/api/health` returns `{"status":"ok"}`. The readiness endpoint at `/api/diagnostics` also reports MongoDB connectivity.

In a second terminal, starting from the same repository root, run

```sh
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The home page displays **ebdnb** in `#project-name`. An empty database opens with an empty search result. Sign up to create the first account. Development email links are available from the local mailbox when no mail provider is configured. Both packages declare their local `@ebd/shared` dependency.

From the repository root, `npm run check:course` repeats the clean-clone examination on the current commit using a disposable MongoDB replica set. Stop the two servers first so ports 3000 and 5173 are available. `npm run --silent db:check` pings the configured database and prints its host and database name.

The following settings are optional for the course launch. Render uses `npm run start:prod -w backend` with an explicit HTTPS origin, database, stable secrets and email provider. Provider setup and production seed instructions are in the deployment guide. [Provider setup](docs/SETUP_KEYS.md) · [Deployment](docs/DEPLOYMENT.md)

| Optional setting              | Purpose                                                                                      |
| ----------------------------- | -------------------------------------------------------------------------------------------- |
| `NODE_ENV`                    | Runtime mode. The course start uses development defaults and start:prod selects production.  |
| `PORT`                        | HTTP port, default 3000.                                                                     |
| `APP_URL`                     | Browser origin for cookie writes and links in email, default http://localhost:5173.          |
| `TWO_FACTOR_ENCRYPTION_KEY`   | Stable, independent 32-byte base64 key for authenticator secrets in production.              |
| `LOCATION_PRIVACY_SECRET`     | Stable, independent 32-byte base64 key for approximate public locations in production.       |
| `CURRENCY`                    | Three-letter listing currency, default USD.                                                  |
| `SERVICE_FEE_GUEST_BPS`       | Guest service fee in basis points, default 1200.                                             |
| `SERVICE_FEE_HOST_BPS`        | Host service fee in basis points, default 300.                                               |
| `TAX_BPS`                     | Tax in basis points, default 0.                                                              |
| `LOG_LEVEL`                   | Application log level, default info.                                                         |
| `STRIPE_SECRET_KEY`           | Stripe test secret key for server-side payments. Supply all three Stripe settings together.  |
| `STRIPE_PUBLISHABLE_KEY`      | Stripe test publishable key for the browser payment form.                                    |
| `STRIPE_WEBHOOK_SECRET`       | Stripe signing secret for the payment webhook.                                               |
| `CLOUDINARY_URL`              | Cloudinary connection URL for persistent uploads.                                            |
| `BREVO_API_KEY`               | Brevo transactional HTTP API key, used together with EMAIL_FROM on Render.                   |
| `EMAIL_FROM`                  | Verified sender address or `onboarding@resend.dev` for recipient-locked Resend testing.      |
| `RESEND_TEST_RECIPIENT`       | Optional Resend no-domain sandbox recipient; only the Resend account email can receive mail. |
| `SMTP_HOST`                   | SMTP relay hostname when using the alternative SMTP provider.                                |
| `SMTP_PORT`                   | SMTP submission port, default 587.                                                           |
| `SMTP_USER`                   | SMTP relay username.                                                                         |
| `SMTP_PASS`                   | SMTP relay password.                                                                         |
| `SEED_ADMIN_PASSWORD`         | Private administrator password for an explicit production seed.                              |
| `GOOGLE_CLIENT_ID`            | Google web client ID for sign-in.                                                            |
| `GEOCODER_USER_AGENT`         | Nominatim user agent including a monitored contact email, for address searches.              |
| `GEOCODER_URL`                | Geocoding endpoint, default https://nominatim.openstreetmap.org/search.                      |
| `MONGOMS_DISABLE_POSTINSTALL` | Skip the disposable MongoDB binary download at install time on hosted builders.              |
| `PIXABAY_API_KEY`             | Optional photo-curation API key. Bundled seed photographs work without it.                   |

For a disposable, populated local demo, leave `MONGODB_URI` blank in development. The backend creates a temporary replica set and loads the sample homes and accounts. Its startup banner identifies the local demo logins. An explicitly configured database persists across restarts. The development checkout uses simulated payments when Stripe test keys are absent.

The API reference includes the Bearer and browser-cookie flows. The walkthrough follows the UI, controllers, services and data model for each journey. [API reference](docs/API.md) · [Postman collection](postman/ebd-bnb.postman_collection.json) · [Walkthrough and examiner questions](docs/WALKTHROUGH.md) · [Photo credits](CREDITS.md)
