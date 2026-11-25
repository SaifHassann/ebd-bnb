import { addDays, nightRange } from '@ebd/shared';
export const countedRefunds = (booking) =>
  (booking.refunds ?? []).filter((r) => ['succeeded', 'pending'].includes(r.status ?? 'succeeded'));
export const refundedAmount = (booking) =>
  countedRefunds(booking).reduce((total, r) => total + r.amount, 0);
export function reportRange(query, instant) {
  const to = query.to ?? instant.toISOString().slice(0, 10);
  const from = query.from ?? addDays(to, -29);
  return {
    from,
    to,
    dates: nightRange(from, addDays(to, 1)),
    start: new Date(from + 'T00:00:00Z'),
    end: new Date(addDays(to, 1) + 'T00:00:00Z'),
  };
}
export function csv(columns, rows) {
  const escape = (value) => {
    let text = value === null || value === undefined ? '' : String(value);
    // Spreadsheet applications must not interpret user-entered titles as formulas.
    if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replaceAll('"', '""') + '"';
  };
  return (
    [columns.map((c) => c.label), ...rows.map((row) => columns.map((c) => row[c.key]))]
      .map((row) => row.map(escape).join(','))
      .join('\r\n') + '\r\n'
  );
}
