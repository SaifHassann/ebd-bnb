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
