import sharp from 'sharp';
import { AppError } from '../../utils/AppError.js';

export const PHOTO_WIDTHS = [400, 800, 1600];
export const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

// Seed masters and uploads share decoding, orientation and metadata removal.
// Never use keepMetadata/withMetadata here: EXIF may contain a private GPS location.
export async function processPhoto(
  input,
  { widths = PHOTO_WIDTHS, maxBytes = MAX_PHOTO_BYTES, square = false } = {},
) {
  if (!Buffer.isBuffer(input) || !input.length || input.length > maxBytes)
    throw new AppError(400, 'INVALID_PHOTO', 'Choose an image no larger than 8 MB.');
  try {
    const source = sharp(input, { limitInputPixels: 40000000, failOn: 'warning' });
    const metadata = await source.metadata();
    if (!['jpeg', 'png', 'webp'].includes(metadata.format) || (metadata.pages ?? 1) > 1)
      throw new Error('Unsupported image');
    const variants = [];
    for (const width of widths) {
      const { data, info } = await source
        .clone()
        .rotate()
        .resize({
          width,
          ...(square ? { height: width, fit: 'cover' } : { withoutEnlargement: true }),
        })
        .webp({ quality: 75 })
        .toBuffer({ resolveWithObject: true });
      if (!variants.some((variant) => variant.width === info.width))
        variants.push({ width: info.width, height: info.height, data });
    }
    return variants;
  } catch {
    throw new AppError(
      400,
      'INVALID_PHOTO',
      'Choose a valid, non-animated JPEG, PNG or WebP image.',
    );
  }
}
