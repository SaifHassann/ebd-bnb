import { useQuery, useMutation } from '@tanstack/react-query';
import { getMe, authActions, getMail } from '../services/authService.js';
export const useMe = () =>
  useQuery({
    queryKey: ['auth', 'me'],
    queryFn: getMe,
    retry: false,
    staleTime: 0,
    refetchInterval: 30000,
  });
export const useAuthAction = (action) =>
  useMutation({ mutationFn: authActions[action], retry: false, gcTime: 0 });
export const useMail = (page) =>
  useQuery({
    queryKey: ['mail', page],
    queryFn: ({ signal }) => getMail({ page, signal }),
    staleTime: 0,
    refetchInterval: 10000,
  });
