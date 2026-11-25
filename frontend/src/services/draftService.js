import { apiClient } from './apiClient.js';
export const listDrafts = ({ page, signal }) =>
  apiClient(`/hosting/listings?page=${page}&limit=20`, { signal });
export const getDraft = ({ id, signal }) => apiClient(`/hosting/listings/${id}`, { signal });
export const createDraft = (body) => apiClient('/listings', { method: 'POST', body });
export const updateDraft = ({ id, body }) =>
  apiClient(`/listings/${id}`, { method: 'PATCH', body });
export const deleteDraft = (id) => apiClient(`/listings/${id}`, { method: 'DELETE' });
