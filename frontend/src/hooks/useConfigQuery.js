import { useQuery } from '@tanstack/react-query';
import { getConfig } from '../services/configService.js';
export function useConfigQuery() {
  return useQuery({
    queryKey: ['config'],
    queryFn: ({ signal }) => getConfig(signal),
    staleTime: 0,
    refetchInterval: 15000,
  });
}
