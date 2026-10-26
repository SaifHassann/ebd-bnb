const locale = 'en-GB';
export function formatMoney(cents, currency) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(cents / 100);
}
export function formatDate(value, kind = 'date') {
  if (!value) return '—';
  // Date-only stays always use UTC, so a guest's timezone cannot move a night.
  const date = new Date(
    typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00Z` : value,
  );
  if (Number.isNaN(date.getTime())) return '—';
  const options = {
    date: { day: 'numeric', month: 'short', year: 'numeric' },
    datetime: {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZoneName: 'short',
    },
    month: { month: 'long', year: 'numeric' },
    year: { year: 'numeric' },
    short: { day: 'numeric', month: 'short' },
  };
  return new Intl.DateTimeFormat(locale, { ...options[kind], timeZone: 'UTC' }).format(date);
}
export function formatCount(count, noun, pluralNoun) {
  const number = new Intl.NumberFormat(locale).format(count);
  if (!noun) return number;
  const plural =
    pluralNoun ?? { child: 'children', person: 'people', amenity: 'amenities' }[noun] ?? `${noun}s`;
  return `${number} ${new Intl.PluralRules(locale).select(count) === 'one' ? noun : plural}`;
}
export const plural = formatCount;
