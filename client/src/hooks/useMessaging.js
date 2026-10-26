import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import {
  readMessagingResource,
  writeMessagingResource,
  broadcastUnreadChange,
} from '../services/messagingService.js';
import { invalidateBookings } from './useBookings.js';
export function useMessagingRead(path, query = {}, options = {}) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['messaging', path, query],
    queryFn: ({ signal }) => readMessagingResource(path, query, signal),
    enabled: Boolean(user),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: 'always',
    ...options,
  });
}
export function useMessagingAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: writeMessagingResource,
    onSuccess: () => {
      broadcastUnreadChange();
      return invalidateBookings(client);
    },
  });
}
