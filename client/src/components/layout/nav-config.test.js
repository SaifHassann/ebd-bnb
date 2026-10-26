import { describe, it, expect } from 'vitest';
import {
  shellPositions,
  utilityOrder,
  navigationFor,
  utilitiesFor,
  navConfig,
} from './nav-config.js';
const user = (roles, verified = true) => ({
  roles,
  emailVerifiedAt: verified ? '2026-10-26' : null,
});
describe('shared shell contract', () => {
  it('locks brand, primary and utility positions and utility order for every mode', () => {
    expect(shellPositions).toEqual(['brand', 'primary', 'utilities']);
    expect(utilityOrder).toEqual(['mode-switch', 'notifications', 'inbox', 'avatar']);
    for (const mode of Object.keys(navConfig)) {
      expect(utilitiesFor(mode, user(['guest', 'host', 'admin']))).toEqual([
        'mode-switch',
        'notifications',
        'inbox',
        'avatar',
      ]);
      expect(navConfig[mode].items.every((item) => item.icon && (item.to || item.action))).toBe(
        true,
      );
    }
    expect(utilitiesFor('traveling', null)).toEqual(['avatar']);
    expect(utilitiesFor('traveling', user(['guest'], false))).toEqual([
      'notifications',
      'inbox',
      'avatar',
    ]);
  });
  it('preserves exact destinations and role visibility in desktop and mobile navigation', () => {
    const keys = (mode, identity) => navigationFor(mode, identity).map((item) => item.key);
    expect(keys('traveling', null)).toEqual(['explore', 'profile']);
    expect(keys('traveling', user(['guest']))).toEqual([
      'explore',
      'wishlists',
      'trips',
      'inbox',
      'profile',
    ]);
    expect(keys('hosting', user(['guest']))).toEqual(['listings', 'inbox']);
    expect(keys('hosting', user(['guest', 'host']))).toEqual([
      'today',
      'listings',
      'reservations',
      'calendar',
      'inbox',
      'reviews',
      'earnings',
      'insights',
    ]);
    expect(keys('hosting', user(['guest', 'admin']))).toEqual(['listings', 'calendar', 'inbox']);
    expect(navigationFor('admin', user(['admin'])).map((item) => item.to)).toEqual([
      '/admin',
      '/admin/users',
      '/admin/listings',
      '/admin/listing-reviews',
      '/admin/bookings',
      '/admin/reports',
      '/admin/analytics',
      '/admin/audit',
      '/admin/settings',
    ]);
  });
});
