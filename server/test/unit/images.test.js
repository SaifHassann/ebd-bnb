import { expect, it } from 'vitest';
import sharp from 'sharp';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { processPhoto, MAX_PHOTO_BYTES } from '../../src/providers/storage/images.js';
import { createLocalStorage } from '../../src/providers/storage/local.js';

it('re-encodes all three widths without EXIF/GPS and serves actual dimensions through local storage', async () => {
  const input = await sharp({
    create: { width: 1600, height: 1000, channels: 3, background: '#c5ddd9' },
  })
    .jpeg()
    .withExif({
      IFD0: { ImageDescription: 'Private image' },
      IFD3: {
        GPSLatitudeRef: 'N',
        GPSLatitude: '30/1 3/1 42/1',
        GPSLongitudeRef: 'E',
        GPSLongitude: '31/1 14/1 0/1',
      },
    })
    .toBuffer();
  expect((await sharp(input).metadata()).exif).toBeDefined();
  const variants = await processPhoto(input);
  expect(variants.map(({ width }) => width)).toEqual([400, 800, 1600]);
  const directory = await mkdtemp(join(tmpdir(), 'ebd-photo-'));
  try {
    const storage = createLocalStorage(directory);
    const stored = await storage.save('test-photo', variants);
    expect(stored.url).toBe('/uploads/test-photo/1600.webp');
    for (const variant of variants) {
      const metadata = await sharp(
        await readFile(join(directory, 'test-photo', `${variant.width}.webp`)),
      ).metadata();
      expect(metadata).toMatchObject({ format: 'webp', width: variant.width });
      expect(metadata.exif).toBeUndefined();
      expect(metadata.xmp).toBeUndefined();
      expect(metadata.iptc).toBeUndefined();
    }
    await expect(storage.save('../escape', variants)).rejects.toThrow('Invalid storage key');
    await storage.remove('test-photo');
    await expect(readFile(join(directory, 'test-photo', '400.webp'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

it('rejects oversized inputs and a JPEG-named SVG or arbitrary bytes by decoding content', async () => {
  for (const input of [
    Buffer.alloc(MAX_PHOTO_BYTES + 1),
    Buffer.from('not an image'),
    Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"></svg>'),
  ])
    await expect(processPhoto(input)).rejects.toMatchObject({ status: 400, code: 'INVALID_PHOTO' });
});

it('keeps small masters within their original dimensions and avoids duplicate srcset sizes', async () => {
  const input = await sharp({
    create: { width: 600, height: 400, channels: 3, background: '#c5ddd9' },
  })
    .png()
    .toBuffer();
  expect((await processPhoto(input)).map(({ width }) => width)).toEqual([400, 600]);
});
