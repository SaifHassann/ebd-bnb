import { apiClient } from './apiClient.js';
export async function allWishlists(signal) {
  const data = [];
  let page = 1,
    total;
  do {
    const result = await apiClient(`/wishlists?page=${page}&limit=50`, { signal });
    data.push(...result.data);
    total = result.total;
    page++;
  } while (data.length < total);
  return data;
}
export function readWishlist(id, page, signal) {
  return apiClient(`/wishlists/${id}?page=${page}`, { signal });
}
export function writeWishlist({ id, listingId, method = 'POST', body }) {
  return apiClient(`/wishlists${id ? `/${id}` : ''}${listingId ? `/listings/${listingId}` : ''}`, {
    method,
    body: body ?? {},
  });
}

export const changeShare = ({ id, enable }) =>
  apiClient('/wishlists/' + id + '/share', { method: enable ? 'POST' : 'DELETE', body: {} });
export const readSharedList = (token, page, signal) =>
  apiClient('/shared-wishlists?' + new URLSearchParams({ token, page }), { signal });
