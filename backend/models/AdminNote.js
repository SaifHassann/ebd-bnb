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
