import { access, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { processPhoto } from '../providers/storage/images.js';
import { createLocalStorage, uploadsDirectory } from '../providers/storage/local.js';
import { createCloudinaryStorage } from '../providers/storage/cloudinary.js';

const assets = new URL('./assets/photos/', import.meta.url);

export async function prepareSeedPhotos({ cloudinaryUrl, bundledAssets = false } = {}) {
  const manifest = JSON.parse(await readFile(new URL('manifest.json', assets), 'utf8'));
  if (bundledAssets && !cloudinaryUrl)
    return manifest.map((photo) => {
      const url = `/seed-assets/${encodeURIComponent(photo.file)}`;
      return {
        url,
        widths: Object.fromEntries([400, 800, 1600].map((width) => [width, url])),
        publicId: `seed-${photo.id}`,
        caption: photo.caption,
        types: photo.types,
        cover: photo.cover,
      };
    });
  const local = createLocalStorage();
  const remote = cloudinaryUrl ? createCloudinaryStorage(cloudinaryUrl) : null;
  async function prepare(photo) {
    const input = await readFile(new URL(photo.file, assets));
    const digest = createHash('sha256').update(input).digest('hex').slice(0, 24);
    const key = `seed-v1-${digest}`;
    const metadataFile = resolve(uploadsDirectory, key, 'metadata.json');
    let stored, variants;
    try {
      stored = JSON.parse(await readFile(metadataFile, 'utf8'));
      await Promise.all(
        Object.keys(stored.widths).map((width) =>
          access(resolve(uploadsDirectory, key, `${width}.webp`)),
        ),
      );
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      variants = await processPhoto(input);
      stored = await local.save(key, variants);
      await writeFile(metadataFile, JSON.stringify(stored));
    }
    if (remote) {
      // Reuse the same content-addressed sharp output as local startup; uploading
      // an existing seed must not re-encode every master or delete shared variants.
      variants ??= await Promise.all(
        Object.keys(stored.widths).map(async (width) => ({
          width: Number(width),
          data: await readFile(resolve(uploadsDirectory, key, `${width}.webp`)),
        })),
      );
      stored = await remote.save(key, variants, { cleanupOnError: false });
    }
    return { ...stored, caption: photo.caption, types: photo.types, cover: photo.cover };
  }
  const photos = [];
  // Bound cold-cache decoding/upload memory. Settle the whole batch on failure
  // so no provider work continues after the caller aborts the seed.
  for (let index = 0; index < manifest.length; index += 4) {
    const batch = await Promise.allSettled(manifest.slice(index, index + 4).map(prepare));
    const failure = batch.find((result) => result.status === 'rejected');
    if (failure) throw failure.reason;
    photos.push(...batch.map((result) => result.value));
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
