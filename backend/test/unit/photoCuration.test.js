import { expect, it } from 'vitest';
import { normalizePhotos, reviewedPhotos, searchUrl } from '../../../scripts/photos-fetch.js';

it('uses the exact Openverse license allowlist and landscape/photograph filters anonymously', () => {
  const url = searchUrl('Openverse', 'pool villa');
  expect(url.origin).toBe('https://api.openverse.org');
  expect(Object.fromEntries(url.searchParams)).toMatchObject({
    license: 'cc0,pdm,by',
    license_type: 'commercial,modification',
    aspect_ratio: 'wide',
    category: 'photograph',
    page_size: '20',
  });
  expect(url.searchParams.has('key')).toBe(false);
  const normalized = normalizePhotos(
    'Openverse',
    {
      results: ['cc0', 'pdm', 'by', 'by-sa', 'by-nc', 'by-nd'].map((license) => ({
        id: license,
        license,
        license_version: '4.0',
      })),
    },
    'pool villa',
  );
  expect(normalized.map(({ licenseCode }) => licenseCode)).toEqual(['cc0', 'pdm', 'by']);
});
it('selects Pixabay photographs without putting the key in stored photo metadata', () => {
  expect(searchUrl('Pixabay', 'bedroom', 'test-secret').searchParams.get('key')).toBe(
    'test-secret',
  );
  const records = normalizePhotos(
    'Pixabay',
    {
      hits: [
        {
          id: 1,
          user: 'Photographer',
          tags: 'bedroom',
          pageURL: 'https://pixabay.com/photos/example-1/',
          largeImageURL: 'https://cdn.pixabay.com/example.jpg',
        },
      ],
    },
    'bedroom',
  );
  expect(records[0].license).toBe('Pixabay Content License');
  expect(JSON.stringify(records)).not.toContain('test-secret');
});
it('requires a decision for every candidate, source licensing and explicit visual review before import', () => {
  const candidates = [
    { id: 'openverse-a', provider: 'Openverse', licenseCode: 'by' },
    { id: 'openverse-b', provider: 'Openverse', licenseCode: 'cc0' },
  ];
  const accepted = [
    {
      id: 'openverse-a',
      caption: 'Sunny living room',
      types: ['apartment'],
      licenseCheckedAtSource: true,
      visualReview: 'property; no identifiable people; no watermark; good quality',
    },
  ];
  const review = {
    accepted,
    rejected: [{ id: 'openverse-b', reason: 'Identifiable person in doorway' }],
  };
  expect(reviewedPhotos(candidates, review)).toHaveLength(1);
  expect(() => reviewedPhotos(candidates, { ...review, rejected: [] })).toThrow('every downloaded');
  expect(() =>
    reviewedPhotos(candidates, { ...review, accepted: [{ ...accepted[0], visualReview: '' }] }),
  ).toThrow('Incomplete');
  expect(() =>
    reviewedPhotos([{ ...candidates[0], licenseCode: 'by-nc' }, candidates[1]], review),
  ).toThrow('Disallowed');
});
