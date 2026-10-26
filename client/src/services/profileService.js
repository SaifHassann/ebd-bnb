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
