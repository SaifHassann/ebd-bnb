import { apiClient } from './apiClient.js';
const search = (query) =>
  new URLSearchParams(Object.entries(query).filter(([, v]) => v !== '' && v !== undefined));
export const readReport = (path, query, signal) =>
  apiClient(`${path}?${search(query)}`, { signal });
export const savePayouts = (body) => apiClient('/hosting/payouts', { method: 'PATCH', body });
export async function downloadReport(path, query, filename) {
  const contents = await apiClient(`${path}?${search(query)}`, { responseType: 'text' });
  const url = URL.createObjectURL(new Blob([contents], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
