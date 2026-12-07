import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { generateSyntheticMlBookings } from '../backend/seed/mlBookingDataset.js';

function csvCell(value) {
  if (value === null || value === undefined) return '';
  const text = String(value);
  return /[",\r\n]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text;
}

const records = generateSyntheticMlBookings();
const columns = Object.keys(records[0]);
const output = new URL('../data/ebdnb-synthetic-bookings-v1.csv', import.meta.url);
await mkdir(new URL('../data/', import.meta.url), { recursive: true });
const csv = [
  columns.join(','),
  ...records.map((record) => columns.map((column) => csvCell(record[column])).join(',')),
  '',
].join('\n');
await writeFile(output, csv, 'utf8');
console.log(
  'Exported ' + records.length + ' synthetic booking records to ' + fileURLToPath(output),
);
