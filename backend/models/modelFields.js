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
