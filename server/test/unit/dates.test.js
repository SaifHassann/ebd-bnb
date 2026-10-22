import { expect, it } from 'vitest';
import {
  addDays,
  nightRange,
  parseDateOnly,
  isWeekendNight,
  dateInTimezone,
  zonedDateTimeToUtc,
} from '../../src/utils/dates.js';
it.each(['2026-02-29', '2026-04-31', '2026-1-01', 'abc', '', '2026-01-01T00:00:00Z'])(
  'rejects date %s',
  (date) => {
    expect(() => parseDateOnly(date)).toThrow(RangeError);
  },
);
it.each([
  ['2024-02-28', 1, '2024-02-29'],
  ['2024-02-29', 1, '2024-03-01'],
  ['2026-12-31', 1, '2027-01-01'],
  ['2026-01-01', -1, '2025-12-31'],
])('UTC date arithmetic %s + %i', (date, days, expected) =>
  expect(addDays(date, days)).toBe(expected),
);
it('uses exclusive checkout and permits back-to-back stays', () => {
  expect(nightRange('2026-10-24', '2026-10-26')).toEqual(['2026-10-24', '2026-10-25']);
  expect(nightRange('2026-10-26', '2026-10-27')).toEqual(['2026-10-26']);
  for (const [start, end] of [
    ['2026-01-01', '2026-01-01'],
    ['2026-01-02', '2026-01-01'],
    ['2026-01-01', '2028-01-01'],
  ])
    expect(() => nightRange(start, end)).toThrow();
  expect(() => addDays('2026-01-01', 1.5)).toThrow();
});
it.each([
  ['2026-10-22', false],
  ['2026-10-23', true],
  ['2026-10-24', true],
  ['2026-10-25', false],
])('Fri/Sat weekend %s', (date, expected) => expect(isWeekendNight(date)).toBe(expected));
it.each([
  ['2026-03-28', '15:00', 'Europe/Berlin', '2026-03-28T14:00:00.000Z'],
  ['2026-03-29', '15:00', 'Europe/Berlin', '2026-03-29T13:00:00.000Z'],
  ['2026-10-25', '15:00', 'Europe/Berlin', '2026-10-25T14:00:00.000Z'],
  ['2026-04-23', '15:00', 'Africa/Cairo', '2026-04-23T13:00:00.000Z'],
  ['2026-04-24', '15:00', 'Africa/Cairo', '2026-04-24T12:00:00.000Z'],
  ['2026-10-30', '15:00', 'Africa/Cairo', '2026-10-30T13:00:00.000Z'],
  ['2026-10-25', '02:30', 'Europe/Berlin', '2026-10-25T00:30:00.000Z'],
])('local check-in conversion %s %s %s', (date, time, timezone, expected) => {
  expect(zonedDateTimeToUtc(date, time, timezone).toISOString()).toBe(expected);
});
it('rejects DST gaps, bad clocks and unknown zones', () => {
  expect(() => zonedDateTimeToUtc('2026-03-29', '02:30', 'Europe/Berlin')).toThrow();
  expect(() => zonedDateTimeToUtc('2026-04-24', '00:30', 'Africa/Cairo')).toThrow();
  expect(() => zonedDateTimeToUtc('2026-01-01', '24:00', 'UTC')).toThrow();
  expect(() => zonedDateTimeToUtc('2026-01-01', '15:00', 'Unknown')).toThrow();
});
it('derives today in the listing timezone from an explicit instant', () => {
  expect(dateInTimezone(new Date('2026-06-01T22:30:00Z'), 'Africa/Cairo')).toBe('2026-06-02');
  expect(dateInTimezone(new Date('2026-06-01T22:30:00Z'), 'America/New_York')).toBe('2026-06-01');
});
