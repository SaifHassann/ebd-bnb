import { apiClient } from './apiClient.js';
import { searchParams } from '../lib/search.js';
export const readBookingResource = (path, query, signal) =>
  apiClient(`${path}?${searchParams(query ?? {})}`, { signal });
export const writeBookingResource = ({ path, method = 'POST', body = {}, key }) =>
  apiClient(path, { method, body, ...(key ? { headers: { 'Idempotency-Key': key } } : {}) });
export const startPayment = (id) =>
  writeBookingResource({ path: `/bookings/${id}/payment`, key: `payment-${id}` });
