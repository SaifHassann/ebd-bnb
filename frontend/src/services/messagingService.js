import { apiClient } from './apiClient.js';
import { searchParams } from '../lib/search.js';
export const readMessagingResource = (path, query, signal) =>
  apiClient(`${path}?${searchParams(query ?? {})}`, { signal });
export const writeMessagingResource = ({ path, method = 'POST', body = {} }) =>
  apiClient(path, { method, body });
export function broadcastUnreadChange() {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel('ebd-messaging');
  channel.postMessage({ refresh: true });
  channel.close();
}
