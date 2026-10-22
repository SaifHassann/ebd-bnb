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
