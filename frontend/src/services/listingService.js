import { apiClient } from './apiClient.js';
import { searchParams, tripParams } from '../lib/search.js';
export function listListings(filters, signal) {
  return apiClient(`/listings?${searchParams(filters)}`, { signal });
}
export function getListing(id, signal) {
  return apiClient(`/listings/${encodeURIComponent(id)}`, { signal });
}
export function getDestinations(q, signal) {
  return apiClient(`/listings/destinations?${searchParams({ q })}`, { signal });
}
export function getCalendar(id, range, signal) {
  return apiClient(`/listings/${encodeURIComponent(id)}/calendar?${searchParams(range)}`, {
    signal,
  });
}
export function getQuote(id, trip, signal) {
  return apiClient(`/listings/${encodeURIComponent(id)}/quote?${tripParams(trip)}`, { signal });
}
