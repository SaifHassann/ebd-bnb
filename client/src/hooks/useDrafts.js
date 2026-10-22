import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import * as service from '../services/draftService.js';
export const useDrafts = (page) =>
  useQuery({
    queryKey: ['drafts', page],
    queryFn: ({ signal }) => service.listDrafts({ page, signal }),
  });
export const useDraft = (id) =>
  useQuery({
    queryKey: ['draft', id],
    queryFn: ({ signal }) => service.getDraft({ id, signal }),
    enabled: Boolean(id),
  });
export function useDraftMutation(action) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: service[action],
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ['drafts'] });
      client.invalidateQueries({ queryKey: ['draft'] });
      client.invalidateQueries({ queryKey: ['listings'] });
    },
  });
}
