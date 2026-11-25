import { apiClient } from './apiClient.js';
export const getSecurity = ({ signal } = {}) => apiClient('/auth/security', { signal });
export const getSessions = ({ page = 1, signal } = {}) =>
  apiClient(`/auth/sessions?page=${page}&limit=10`, { signal });
export const securityAction = ({ path, method = 'POST', body = {} }) =>
  apiClient(`/auth/${path}`, { method, body });
