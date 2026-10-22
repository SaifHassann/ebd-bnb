import { apiClient } from './apiClient.js';
export const adminRead = (path, query, signal) =>
  apiClient(
    `/admin${path}?${new URLSearchParams(Object.entries(query).filter(([, value]) => value !== '' && value !== undefined))}`,
    { signal },
  );
export const adminWrite = ({ path, method = 'PATCH', body }) =>
  apiClient(`/admin${path}`, { method, body });
export const saveMode = (mode) => apiClient('/users/me/mode', { method: 'PATCH', body: { mode } });
