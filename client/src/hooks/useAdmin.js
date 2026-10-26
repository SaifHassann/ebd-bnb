import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminRead, adminWrite } from '../services/adminService.js';
export const useAdminRead = (path, query = {}) =>
  useQuery({
    queryKey: ['admin', path, query],
    queryFn: ({ signal }) => adminRead(path, query, signal),
    staleTime: 0,
    retry: false,
  });
export function useAdminWrite() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: adminWrite,
    onSuccess: async () => {
      await Promise.all(
        [
          'admin',
          'config',
          'listings',
          'listing',
          'drafts',
          'draft',
          'auth',
          'reports',
          'bookings',
          'reviews',
          'messaging',
        ].map((key) => client.invalidateQueries({ queryKey: [key] })),
      );
    },
  });
}
