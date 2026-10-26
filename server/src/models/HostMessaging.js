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
