const DAY_MS = 86400000;

export function parseDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new RangeError('Expected YYYY-MM-DD');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    throw new RangeError('Invalid calendar date');
  return date;
}

export function addDays(value, days) {
  if (!Number.isSafeInteger(days)) throw new RangeError('Days must be an integer');
  const result = new Date(parseDateOnly(value).getTime() + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
  parseDateOnly(result);
  return result;
}

export function nightRange(checkIn, checkOut) {
  const count = (parseDateOnly(checkOut) - parseDateOnly(checkIn)) / DAY_MS;
  if (count < 1 || count > 366) throw new RangeError('A stay must contain 1–366 nights');
  return Array.from({ length: count }, (_, index) => addDays(checkIn, index));
}

export function isWeekendNight(value) {
  return [5, 6].includes(parseDateOnly(value).getUTCDay());
}

function localParts(instant, timezone) {
  return Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(instant)
      .map(({ type, value }) => [type, value]),
  );
}

export function dateInTimezone(instant, timezone) {
  const parts = localParts(instant, timezone);
  return `${parts.year}-${parts.month}-${parts.day}`;
}

// Check offsets on both sides of a DST boundary. Gaps are rejected; overlaps use the earlier instant.
export function zonedDateTimeToUtc(date, time, timezone) {
  parseDateOnly(date);
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new RangeError('Expected HH:mm');
  const wall = new Date(`${date}T${time}:00.000Z`).getTime();
  const offsets = new Set(
    [-2, -1, 0, 1, 2].map((days) => {
      const sample = wall + days * DAY_MS;
      const p = localParts(new Date(sample), timezone);
      return (
        new Date(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`).getTime() -
        sample
      );
    }),
  );
  const matches = [...offsets]
    .map((offset) => new Date(wall - offset))
    .filter((candidate) => {
      const p = localParts(candidate, timezone);
      return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}` === `${date} ${time}`;
    })
    .sort((a, b) => a - b);
  if (!matches.length) throw new RangeError('Local time does not exist in this timezone');
  return matches[0];
}
