import { apiClient } from './apiClient.js';
export function listListings(filters, signal) {
  const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== ''));
  return apiClient(`/listings?${query}`, { signal });
}
export function getListing(id, signal) {
  return apiClient(`/listings/${encodeURIComponent(id)}`, { signal });
}
