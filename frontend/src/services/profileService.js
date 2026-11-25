import { apiClient } from './apiClient.js';
export function readProfile(id, signal) {
  return apiClient(`/users/${id}`, { signal });
}
export function readProfileListings(id, page, signal) {
  return apiClient(`/users/${id}/listings?page=${page}`, { signal });
}
export function saveProfile(body) {
  return apiClient('/users/me', { method: 'PATCH', body });
}
export function saveAvatar(file) {
  const body = new FormData();
  body.set('photo', file);
  return apiClient('/users/me/avatar', { method: 'PUT', body });
}
export const deleteAccount = (body) => apiClient('/users/me', { method: 'DELETE', body });
export async function downloadAccount() {
  const contents = await apiClient('/users/me/export', { responseType: 'text' });
  const url = URL.createObjectURL(new Blob([contents], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ebd-bnb-account.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
