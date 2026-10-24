import { access, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { processPhoto } from '../src/providers/storage/images.js';
import { createLocalStorage, uploadsDirectory } from '../src/providers/storage/local.js';

const assets = new URL('./assets/photos/', import.meta.url);

export async function prepareSeedPhotos() {
  const manifest = JSON.parse(await readFile(new URL('manifest.json', assets), 'utf8'));
  const storage = createLocalStorage();
  const photos = [];
  for (const photo of manifest) {
    const input = await readFile(new URL(photo.file, assets));
    const digest = createHash('sha256').update(input).digest('hex').slice(0, 24);
    const key = `seed-v1-${digest}`;
    const metadataFile = resolve(uploadsDirectory, key, 'metadata.json');
    let stored;
    try {
      stored = JSON.parse(await readFile(metadataFile, 'utf8'));
      await Promise.all(
        Object.keys(stored.widths).map((width) =>
          access(resolve(uploadsDirectory, key, `${width}.webp`)),
        ),
      );
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      stored = await storage.save(key, await processPhoto(input));
      await writeFile(metadataFile, JSON.stringify(stored));
    }
    photos.push({ ...stored, caption: photo.caption, types: photo.types, cover: photo.cover });
  }
  return photos;
}

export function listingPhotos(photos, propertyType, listingIndex) {
  const matching = photos.filter(({ types }) => types.includes(propertyType));
  if (matching.length < 6)
    throw new Error(`Seed photography needs at least six reviewed ${propertyType} images.`);
  const count = Math.min(6 + (listingIndex % 5), matching.length);
  const covers = matching.filter(({ cover }) => cover);
  if (!covers.length) throw new Error(`Seed photography needs a reviewed ${propertyType} cover.`);
  const cover = covers[listingIndex % covers.length];
  const remaining = matching.filter((photo) => photo !== cover);
  const selected = [
    cover,
    ...Array.from(
      { length: count - 1 },
      (_, index) => remaining[(listingIndex * 3 + index) % remaining.length],
    ),
  ];
  return selected.map(({ types: _types, cover: _cover, ...photo }, order) => ({
    ...photo,
    _id: (10000 + listingIndex * 10 + order).toString(16).padStart(24, '0'),
    order,
  }));
}
