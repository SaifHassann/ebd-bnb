import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getSecurity, getSessions, securityAction } from '../services/securityService.js';
export const useSecurity = () =>
  useQuery({ queryKey: ['security'], queryFn: getSecurity, staleTime: 0, retry: false });
export const useSessions = (page) =>
  useQuery({
    queryKey: ['sessions', page],
    queryFn: ({ signal }) => getSessions({ page, signal }),
    staleTime: 0,
    retry: false,
  });
export function useSecurityAction() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: securityAction,
    gcTime: 0,
    retry: false,
    onSuccess: (result) => {
      if (result?.user) client.setQueryData(['auth', 'me'], result.user);
      client.invalidateQueries({ queryKey: ['security'] });
      client.invalidateQueries({ queryKey: ['sessions'] });
    },
  });
}
