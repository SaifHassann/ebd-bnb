const key = 'ebd-appearance';
export function savedTheme() {
  try {
    const value = localStorage.getItem(key);
    return ['light', 'dark'].includes(value) ? value : 'system';
  } catch {
    return 'system';
  }
}
export function applyTheme(value) {
  if (value === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = value;
}
export function saveTheme(value) {
  try {
    if (value === 'system') localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* The current tab still changes. */
  }
  applyTheme(value);
}
