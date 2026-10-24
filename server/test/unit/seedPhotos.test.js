import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { reviewedPhotos } from '../../../scripts/photos-fetch.js';

it('bundles the reviewed, uniquely licensed property masters without private metadata', async () => {
  const assets = new URL('../../seed/assets/photos/', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('manifest.json', assets), 'utf8'));
  const review = JSON.parse(await readFile(new URL('review.json', assets), 'utf8'));
  expect(manifest.length).toBeGreaterThanOrEqual(75);
  expect(manifest.length).toBeLessThanOrEqual(90);
  expect(review.accepted).toHaveLength(manifest.length);
  const reviewed = reviewedPhotos(
    [...manifest, ...review.rejected.map(({ id }) => ({ id }))],
    review,
  );
  expect(reviewed.map(({ id }) => id)).toEqual(manifest.map(({ id }) => id));
  const hashes = new Set();
  for (const photo of manifest) {
    expect(photo.provider).toBe('Openverse');
    expect(['cc0', 'pdm', 'by']).toContain(photo.licenseCode);
    expect(photo.author).toBeTruthy();
    expect(photo.sourceUrl).toMatch(/^https:\/\//);
    expect(photo.sourceLicenseVerifiedAt).toBeTruthy();
    const data = await readFile(new URL(photo.file, assets));
    hashes.add(createHash('sha256').update(data).digest('hex'));
    const metadata = await sharp(data).metadata();
    expect(metadata).toMatchObject({ format: 'webp' });
    expect(metadata.width).toBeLessThanOrEqual(1600);
    expect(metadata.width).toBeGreaterThan(metadata.height);
    expect(metadata.exif).toBeUndefined();
    expect(metadata.xmp).toBeUndefined();
  }
  expect(hashes.size).toBe(manifest.length);
});
