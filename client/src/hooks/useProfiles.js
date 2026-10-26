import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import {
  readProfile,
  readProfileListings,
  saveProfile,
  saveAvatar,
} from '../services/profileService.js';
export function useProfile(id) {
  return useQuery({
    queryKey: ['profiles', id],
    queryFn: ({ signal }) => readProfile(id, signal),
    retry: false,
  });
}
export function useProfileListings(id, page, enabled) {
  return useQuery({
    queryKey: ['profiles', id, 'listings', page],
    queryFn: ({ signal }) => readProfileListings(id, page, signal),
    enabled,
    retry: false,
  });
}
export function useProfileAction(avatar = false) {
  const client = useQueryClient(),
    { acceptUser } = useAuth();
  return useMutation({
    mutationFn: avatar ? saveAvatar : saveProfile,
    onSuccess: ({ user }) => {
      acceptUser(user);
      client.invalidateQueries({ queryKey: ['profiles'] });
    },
  });
}
