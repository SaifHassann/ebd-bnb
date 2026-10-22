import { afterEach, expect, it } from 'vitest';
import { now, setClock, resetClock } from '../../src/utils/clock.js';
afterEach(resetClock);
it('advances under an injected clock and returns defensive copies', () => {
  const date = new Date('2026-10-21T12:00:00Z');
  setClock(() => date);
  expect(now().toISOString()).toBe('2026-10-21T12:00:00.000Z');
  now().setUTCFullYear(2000);
  expect(now().getUTCFullYear()).toBe(2026);
  date.setUTCDate(22);
  expect(now().getUTCDate()).toBe(22);
});
it('resets to real UTC instants', () => {
  setClock(() => new Date(0));
  resetClock();
  expect(Math.abs(now().getTime() - new Date().getTime())).toBeLessThan(1000);
});
