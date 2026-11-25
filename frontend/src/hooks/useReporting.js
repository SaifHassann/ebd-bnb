import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { readReport, savePayouts } from '../services/reportingService.js';
export const useReport = (path, query = {}) =>
  useQuery({
    queryKey: ['reports', path, query],
    queryFn: ({ signal }) => readReport(path, query, signal),
    refetchInterval: 30000,
  });
export function usePayouts() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: savePayouts,
    onSuccess: () => client.invalidateQueries({ queryKey: ['reports'] }),
  });
}
