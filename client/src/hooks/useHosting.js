import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as service from '../services/hostingService.js';
export function useHostingAction(action) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: service[action],
    onSuccess: () => {
      for (const key of ['draft', 'drafts', 'hostCalendar', 'listings', 'calendar', 'quote'])
        client.invalidateQueries({ queryKey: [key] });
    },
  });
}
export const useHostCalendar = (input) =>
  useQuery({
    queryKey: ['hostCalendar', input],
    queryFn: ({ signal }) => service.readCalendar({ ...input, signal }),
  });
