import { it, expect } from 'vitest';
import { maskContact } from '../../src/utils/masking.js';
it.each([
  'name@example.com',
  '+20 101 234 5678',
  '01012345678',
  '+49 (30) 1234 5678',
  '030 1234567',
  'https://example.com/page',
  'www.example.de',
  'example.org',
  'example.dev/contact',
  'example.info',
  '415-555-1212',
  '(415) 555-1212',
])('masks %s before persistence', (text) => {
  expect(maskContact(text)).toBe('[hidden until booking is confirmed]');
});
it('preserves dates, prices, short counts and ordinary prose', () => {
  const text = 'Two guests, $150.50, arriving 2028-06-10 at 15:00 for 3 nights.';
  expect(maskContact(text)).toBe(text);
});
