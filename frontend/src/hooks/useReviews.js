import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { readReviews, writeReview } from '../services/reviewService.js';
export function useReviews(path, query = {}, options = {}) {
  return useQuery({
    queryKey: ['reviews', path, query],
    queryFn: ({ signal }) => readReviews(path, query, signal),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: 'always',
    ...options,
  });
}
export function useReviewAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: writeReview,
    onSuccess: () =>
      client.invalidateQueries({
        predicate: (query) =>
          ['reviews', 'listings', 'listing', 'profiles', 'bookings', 'notifications'].includes(
            query.queryKey[0],
          ),
      }),
  });
}
