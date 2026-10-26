import { apiClient } from './apiClient.js';
export function readReviews(path, query, signal) {
  return apiClient(`${path}?${new URLSearchParams(query)}`, { signal });
}
export function writeReview({ path, body }) {
  return apiClient(path, { method: 'POST', body });
}
