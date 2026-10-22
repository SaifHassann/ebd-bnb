import { Schema, model } from 'mongoose';
import { modelOptions } from './modelFields.js';
const schema = new Schema(
  { to: String, subject: String, html: String, text: String },
  modelOptions,
);
schema.index({ createdAt: -1 });
export const DevEmail = model('DevEmail', schema);
