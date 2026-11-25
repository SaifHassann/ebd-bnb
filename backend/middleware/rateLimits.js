import { rateLimit } from 'express-rate-limit';
import { now } from '../utils/clock.js';
// Clock-aware in-process windows; account lockout and resend limits are durable in MongoDB.
class ClockStore {
  localKeys = true;
  entries = new Map();
  init({ windowMs }) {
    this.windowMs = windowMs;
  }
  async increment(key) {
    const instant = now();
    for (const [entryKey, entry] of this.entries)
      if (entry.resetTime <= instant) this.entries.delete(entryKey);
    let entry = this.entries.get(key);
    if (!entry) {
      entry = { totalHits: 0, resetTime: new Date(instant.getTime() + this.windowMs) };
      this.entries.set(key, entry);
    }
    entry.totalHits += 1;
    return { ...entry };
  }
  async decrement(key) {
    const entry = this.entries.get(key);
    if (entry) entry.totalHits = Math.max(0, entry.totalHits - 1);
  }
  async resetKey(key) {
    this.entries.delete(key);
  }
}
export function authRateLimit(limit, windowMs, keyGenerator) {
  return rateLimit({
    limit,
    windowMs,
    store: new ClockStore(),
    ...(keyGenerator ? { keyGenerator } : {}),
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler(req, res) {
      const retryAfter = Math.max(1, Math.ceil((req.rateLimit.resetTime - now()) / 1000));
      res.set('Retry-After', String(retryAfter)).status(429).json({
        error: 'Too many attempts. Please try again later.',
        code: 'RATE_LIMITED',
        retryAfter,
      });
    },
  });
}
