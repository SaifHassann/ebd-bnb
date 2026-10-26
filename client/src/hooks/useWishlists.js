import { useQuery, useMutation, useQueryClient, useIsMutating } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import { allWishlists, readWishlist, writeWishlist } from '../services/wishlistService.js';
export function useWishlists() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['wishlists', user?._id],
    queryFn: ({ signal }) => allWishlists(signal),
    enabled: Boolean(user),
    staleTime: 30000,
    retry: false,
  });
}
export function useWishlist(id, page) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['wishlist', user?._id, id, page],
    queryFn: ({ signal }) => readWishlist(id, page, signal),
    enabled: Boolean(user),
    retry: false,
  });
}
export function useWishlistBusy() {
  return useIsMutating({ mutationKey: ['wishlist-write'] }) > 0;
}
export function useWishlistAction() {
  const client = useQueryClient(),
    { user } = useAuth(),
    key = ['wishlists', user?._id];
  return useMutation({
    mutationKey: ['wishlist-write'],
    scope: { id: 'wishlist-write' },
    mutationFn: writeWishlist,
    onMutate: async ({ id, listingId, method, listing }) => {
      await client.cancelQueries({
        predicate: (q) => ['wishlists', 'wishlist'].includes(q.queryKey[0]),
      });
      const previous = client.getQueryData(key),
        details = client.getQueriesData({ queryKey: ['wishlist', user?._id] });
      if (listingId) {
        const add = method === 'PUT';
        client.setQueryData(key, (lists) =>
          lists?.map((list) => {
            if (list._id !== id) return list;
            const ids = add
              ? [...new Set([...list.listingIds, listingId])]
              : list.listingIds.filter((value) => value !== listingId);
            return {
              ...list,
              listingIds: ids,
              count: ids.length,
              cover: list.cover || (add && listing?.photos?.[0]) || null,
            };
          }),
        );
        if (!add)
          for (const [cacheKey, result] of details)
            if (result?.wishlist._id === id) {
              const present = result.data.some((row) => row._id === listingId);
              client.setQueryData(cacheKey, {
                ...result,
                data: result.data.filter((row) => row._id !== listingId),
                total: result.total - Number(present),
              });
            }
      } else if (id && method === 'DELETE')
        client.setQueryData(key, (lists) => lists?.filter((list) => list._id !== id));
      return { previous, details };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
      for (const [cacheKey, value] of context?.details ?? []) client.setQueryData(cacheKey, value);
    },
    onSettled: () =>
      client.invalidateQueries({
        predicate: (q) => ['wishlists', 'wishlist'].includes(q.queryKey[0]),
      }),
  });
}
