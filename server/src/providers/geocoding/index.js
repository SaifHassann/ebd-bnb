import { setTimeout as delay } from 'node:timers/promises';
import { performance } from 'node:perf_hooks';
import { AppError } from '../../utils/AppError.js';
// One queue across requests in this single-process deployment, including failures.
let queue = Promise.resolve();
let nextRequestAt = 0;
const cache = new Map();
export function createGeocoder(env, fetcher = fetch) {
  return async (query) => {
    if (!env.GEOCODER_USER_AGENT)
      throw new AppError(
        503,
        'GEOCODING_DISABLED',
        'Use the map pin or enter coordinates manually.',
      );
    const key = `${env.GEOCODER_URL}|${query.trim().toLowerCase()}`;
    const run = async () => {
      if (cache.has(key)) return cache.get(key);
      const url = new URL(env.GEOCODER_URL || 'https://nominatim.openstreetmap.org/search');
      url.search = new URLSearchParams({ q: query, format: 'jsonv2', limit: '5' });
      // Timers can wake early. Check the monotonic deadline again before sending.
      while (performance.now() < nextRequestAt) {
        await delay(Math.ceil(nextRequestAt - performance.now()));
      }
      try {
        const response = await fetcher(url, {
          headers: { 'User-Agent': env.GEOCODER_USER_AGENT, Accept: 'application/json' },
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error('Geocoding unavailable');
        const data = (await response.json())
          .map((item) => ({
            label: String(item.display_name),
            latitude: Number(item.lat),
            longitude: Number(item.lon),
          }))
          .filter(
            (item) =>
              Number.isFinite(item.latitude) &&
              Math.abs(item.latitude) <= 90 &&
              Number.isFinite(item.longitude) &&
              Math.abs(item.longitude) <= 180,
          );
        if (cache.size >= 1000) cache.delete(cache.keys().next().value);
        cache.set(key, data);
        return data;
      } catch {
        throw new AppError(
          503,
          'GEOCODING_UNAVAILABLE',
          'Map lookup is unavailable. Place the pin manually or try again.',
        );
      } finally {
        nextRequestAt = performance.now() + 1000;
      }
    };
    const result = queue.then(run, run);
    queue = result.catch(() => {});
    return result;
  };
}
