import { apiClient } from './apiClient.js';
export const publishListing = ({ id }) =>
  apiClient(`/listings/${id}/publication`, { method: 'POST', body: {} });
export const unlistListing = ({ id }) =>
  apiClient(`/listings/${id}/publication`, { method: 'DELETE', body: {} });
export const uploadPhoto = ({ id, file }) => {
  const body = new FormData();
  body.append('photo', file);
  return apiClient(`/listings/${id}/photos`, { method: 'POST', body });
};
export const orderPhotos = ({ id, photos }) =>
  apiClient(`/listings/${id}/photos`, { method: 'PATCH', body: { photos } });
export const deletePhoto = ({ id, photoId }) =>
  apiClient(`/listings/${id}/photos/${photoId}`, { method: 'DELETE', body: {} });
export const readCalendar = ({ id, start, end, page = 1, signal }) =>
  apiClient(
    `${id ? `/hosting/listings/${id}/calendar` : '/hosting/calendar'}?${new URLSearchParams({ start, end, ...(id ? {} : { page, limit: 10 }) })}`,
    { signal },
  );
export const editCalendar = ({ id, body }) =>
  apiClient(`/listings/${id}/calendar`, { method: 'PUT', body });
export const rotateCalendar = ({ id }) =>
  apiClient(`/listings/${id}/calendar-token`, { method: 'POST', body: {} });
export const geocode = ({ q }) => apiClient(`/geocode?${new URLSearchParams({ q })}`);
