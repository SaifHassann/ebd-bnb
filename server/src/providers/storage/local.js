import { mkdir, writeFile, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export const uploadsDirectory = fileURLToPath(new URL('../../../uploads/', import.meta.url));
const validKey = /^[a-z0-9-]+$/;

export function createLocalStorage(directory = uploadsDirectory) {
  function photoDirectory(key) {
    if (!validKey.test(key)) throw new Error('Invalid storage key');
    return resolve(directory, key);
  }
  return {
    async save(key, variants) {
      const destination = photoDirectory(key);
      await mkdir(destination, { recursive: true });
      const widths = {};
      for (const variant of variants) {
        await writeFile(resolve(destination, `${variant.width}.webp`), variant.data);
        widths[variant.width] = `/uploads/${key}/${variant.width}.webp`;
      }
      const largest = Math.max(...variants.map(({ width }) => width));
      return { url: widths[largest], widths, publicId: key };
    },
    async remove(key) {
      await rm(photoDirectory(key), { recursive: true, force: true });
    },
  };
}
