import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  readBookingResource,
  writeBookingResource,
  startPayment,
} from '../services/bookingService.js';
import { broadcastUnreadChange } from '../services/messagingService.js';
import { useAuth } from '../context/AuthContext.jsx';
export const bookingQueryFamilies = [
  'bookings',
  'messaging',
  'notifications',
  'calendar',
  'host-calendar',
  'quote',
  'listings',
  'listing',
  'admin',
  'reviews',
  'profiles',
  'reports',
];
export function invalidateBookings(client) {
  return client.invalidateQueries({
    predicate: (q) => bookingQueryFamilies.includes(q.queryKey[0]),
  });
}
export function useBookingRead(path, query = {}, options = {}) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['bookings', path, query],
    queryFn: ({ signal }) => readBookingResource(path, query, signal),
    enabled: Boolean(user),
    staleTime: 0,
    retry: false,
    refetchOnWindowFocus: 'always',
    ...options,
  });
}
export function useBookingAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: writeBookingResource,
    onSuccess: () => {
      broadcastUnreadChange();
      return invalidateBookings(client);
    },
  });
}
export function usePayment(id) {
  return useQuery({
    queryKey: ['bookings', 'payment', id],
    queryFn: () => startPayment(id),
    staleTime: Infinity,
    retry: false,
  });
}
