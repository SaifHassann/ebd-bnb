import { it, expect, vi } from 'vitest';
import { listingQuality, missingListingSteps } from '@ebd/shared';
import { createGeocoder } from '../../src/providers/geocoding/index.js';
it('quality thresholds are recommendations, duplicate amenities do not earn points and every action links to a wizard step', () => {
  expect(listingQuality({}).score).toBe(0);
  const listing = {
    photos: Array.from({ length: 5 }, () => ({ url: '/photo.webp' })),
    description: 'x'.repeat(299),
    amenities: Array(10).fill('wifi'),
    houseRules: { pets: false, smoking: false, events: false },
    pricing: { pricePerNight: 100 },
  };
  expect(listingQuality(listing).score).toBe(40);
  expect(missingListingSteps(listing).some((d) => d.step === 'photos')).toBe(false);
  listing.description += 'x';
  expect(listingQuality(listing).score).toBe(65);
  listing.photos.push({}, {}, {});
  expect(listingQuality(listing).score).toBe(85);
  listing.amenities = [
    'wifi',
    'kitchen',
    'heating',
    'washer',
    'pool',
    'balcony',
    'garden',
    'parking',
    'smoke_alarm',
    'air_conditioning',
  ];
  expect(listingQuality(listing).score).toBe(100);
});
it('geocoder caches normalized user searches and serializes uncached calls at no more than one per second', async () => {
  const starts = [];
  const fetcher = vi.fn(async (_url, options) => {
    starts.push(performance.now());
    expect(options.headers['User-Agent']).toContain('@');
    return {
      ok: true,
      json: async () => [
        { display_name: 'Cairo', lat: '30', lon: '31' },
        { display_name: 'Bad coordinate', lat: '999', lon: 'NaN' },
      ],
    };
  });
  const geocode = createGeocoder(
    {
      GEOCODER_USER_AGENT: 'ebd-test contact@example.test',
      GEOCODER_URL: 'https://nominatim.openstreetmap.org/search',
    },
    fetcher,
  );
  expect(await geocode('Unit Cairo')).toEqual([{ label: 'Cairo', latitude: 30, longitude: 31 }]);
  await geocode(' unit cairo ');
  expect(fetcher).toHaveBeenCalledTimes(1);
  await Promise.all([geocode('Unit Giza'), geocode('Unit Luxor')]);
  expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(1000);
  expect(starts[2] - starts[1]).toBeGreaterThanOrEqual(1000);
  const unavailable = createGeocoder(
    { GEOCODER_USER_AGENT: 'ebd-test contact@example.test' },
    async () => ({ ok: false }),
  );
  await expect(unavailable('Unavailable')).rejects.toMatchObject({ code: 'GEOCODING_UNAVAILABLE' });
});
