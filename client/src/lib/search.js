export function searchParams(values) {
  return new URLSearchParams(
    Object.entries(values)
      .filter(([, value]) => value !== '' && value !== undefined && value !== null)
      .map(([key, value]) => [key, Array.isArray(value) ? value.join(',') : String(value)]),
  );
}
export function readSearch(params) {
  return Object.fromEntries(params);
}
export function tripParams(values) {
  return searchParams(
    Object.fromEntries(
      ['checkIn', 'checkOut', 'adults', 'children', 'infants', 'pets']
        .filter((key) => values[key] !== undefined)
        .map((key) => [key, values[key]]),
    ),
  );
}
export function label(value) {
  return value.replaceAll('_', ' ').replace(/^./, (v) => v.toUpperCase());
}
