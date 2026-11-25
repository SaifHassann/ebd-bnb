import { beforeEach, afterEach, expect, it } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { ThemeToggle } from './ThemeToggle.jsx';
import { applyTheme, savedTheme } from '../../lib/theme.js';
beforeEach(() => {
  localStorage.removeItem('ebd-appearance');
  applyTheme('system');
});
afterEach(cleanup);
it('persists explicit appearance, restores it on startup and returns to the device setting', () => {
  render(<ThemeToggle />);
  fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
  expect(savedTheme()).toBe('dark');
  expect(document.documentElement.dataset.theme).toBe('dark');
  applyTheme('system');
  applyTheme(savedTheme());
  expect(document.documentElement.dataset.theme).toBe('dark');
  fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
  expect(savedTheme()).toBe('light');
  fireEvent.click(screen.getByRole('button', { name: 'Use device setting' }));
  expect(document.documentElement.dataset.theme).toBeUndefined();
  expect(localStorage.getItem('ebd-appearance')).toBeNull();
});
