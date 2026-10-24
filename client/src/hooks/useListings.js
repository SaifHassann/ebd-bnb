import { useQuery } from '@tanstack/react-query';
import * as listings from '../services/listingService.js';
export function useListings(filters) {
  return useQuery({
    queryKey: ['listings', filters],
    queryFn: ({ signal }) => listings.listListings(filters, signal),
    staleTime: 30000,
    retry: 1,
  });
}
export function useListing(id) {
  return useQuery({
    queryKey: ['listing', id],
    queryFn: ({ signal }) => listings.getListing(id, signal),
    staleTime: 30000,
    retry: false,
  });
}
export function useDestinations(q) {
  return useQuery({
    queryKey: ['destinations', q],
    queryFn: ({ signal }) => listings.getDestinations(q, signal),
    staleTime: 60000,
  });
}
export function useCalendar(id, range) {
  return useQuery({
    queryKey: ['calendar', id, range],
    queryFn: ({ signal }) => listings.getCalendar(id, range, signal),
    retry: false,
  });
}
export function useQuote(id, trip) {
  return useQuery({
    queryKey: ['quote', id, trip],
    queryFn: ({ signal }) => listings.getQuote(id, trip, signal),
    enabled: Boolean(trip.checkIn && trip.checkOut),
    retry: false,
    staleTime: 0,
  });
}
