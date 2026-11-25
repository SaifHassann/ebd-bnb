import { it, expect } from 'vitest';
import { formatMoney, formatDate, formatCount } from './format.js';
it('formats minor units without changing totals and uses runtime currency', () => {
  expect(formatMoney(12345, 'USD')).toBe('$123.45');
  expect(formatMoney(0, 'EUR')).toBe('€0.00');
});
it('keeps date-only stays in UTC and labels timestamp zones', () => {
  expect(formatDate('2026-03-29')).toBe('29 Mar 2026');
  expect(formatDate('2026-03-29T00:15:00Z', 'datetime')).toBe('29 Mar 2026, 00:15 UTC');
  expect(formatDate('2026-10-01', 'month')).toBe('October 2026');
  expect(formatDate(null)).toBe('—');
});
it('uses correct zero, singular, irregular and grouped count forms', () => {
  expect(formatCount(1, 'guest')).toBe('1 guest');
  expect(formatCount(0, 'child')).toBe('0 children');
  expect(formatCount(1, 'child')).toBe('1 child');
  expect(formatCount(2, 'amenity')).toBe('2 amenities');
  expect(formatCount(1200, 'night')).toBe('1,200 nights');
});
