import { it, expect } from 'vitest';
import { expectedAuditDenial, expectedConsoleDiagnostic } from '../../../e2e/audit-events.js';
const base = 'http://127.0.0.1:5273';
const id = '000000000000000000000001';
it('route audit classifies anonymous session absence but never masks an authenticated failure or rate limit', () => {
  const row = { url: base + '/api/auth/refresh', status: 401 };
  expect(expectedAuditDenial(row, 'seeded', 'visitor')).toBeTruthy();
  expect(expectedAuditDenial(row, 'seeded', 'guest')).toBeNull();
  expect(expectedAuditDenial({ ...row, status: 429 }, 'seeded', 'visitor')).toBeNull();
});
it('route audit distinguishes known foreign records from owner and admin-authorized reads', () => {
  for (const role of ['guest', 'host', 'admin'])
    expect(
      expectedAuditDenial({ url: `${base}/api/bookings/${id}`, status: 403 }, 'seeded', role),
    ).toBeNull();
  expect(
    expectedAuditDenial({ url: `${base}/api/wishlists/${id}`, status: 403 }, 'seeded', 'host'),
  ).toBeTruthy();
  expect(
    expectedAuditDenial({ url: `${base}/api/wishlists/${id}`, status: 403 }, 'seeded', 'guest'),
  ).toBeNull();
  expect(
    expectedAuditDenial({ url: `${base}/api/conversations/${id}`, status: 403 }, 'seeded', 'admin'),
  ).toBeTruthy();
  expect(
    expectedAuditDenial({ url: `${base}/api/conversations/${id}`, status: 403 }, 'seeded', 'host'),
  ).toBeNull();
});
it('route audit allows only deliberate identity-only missing records', () => {
  const row = { url: `${base}/api/listings/${id}`, status: 404 };
  expect(expectedAuditDenial(row, 'identity-only', 'guest')).toBeTruthy();
  expect(expectedAuditDenial(row, 'seeded', 'guest')).toBeNull();
  expect(
    expectedAuditDenial({ url: `${base}/api/config`, status: 404 }, 'identity-only', 'guest'),
  ).toBeNull();
});
it('late Chromium resource diagnostics require an observed exact URL and HTTP status', () => {
  const url = base + '/api/auth/me',
    reason = { url, status: 401, reason: 'Visitor has no session' };
  const observed = new Map([[`${url}|401`, reason]]);
  const error = {
    url,
    text: 'Failed to load resource: the server responded with a status of 401 (Unauthorized)',
  };
  expect(expectedConsoleDiagnostic(error, observed)).toEqual(reason);
  expect(expectedConsoleDiagnostic({ ...error, url: url + '/other' }, observed)).toBeNull();
  expect(
    expectedConsoleDiagnostic({ ...error, text: error.text.replace('401', '429') }, observed),
  ).toBeNull();
  expect(
    expectedConsoleDiagnostic({ ...error, text: 'React Router caught an error' }, observed),
  ).toBeNull();
  expect(expectedConsoleDiagnostic(error, new Map())).toBeNull();
});
