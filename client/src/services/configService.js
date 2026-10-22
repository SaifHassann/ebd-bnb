import { publicConfigSchema } from '@ebd/shared';
import { apiClient, ApiError } from './apiClient.js';
export async function getConfig(signal) {
  const result = publicConfigSchema.safeParse(await apiClient('/config', { signal }));
  if (!result.success)
    throw new ApiError('Unable to load site settings. Please try again.', {
      code: 'INVALID_CONFIG',
    });
  return result.data;
}
