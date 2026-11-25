import multer from 'multer';
import { MAX_PHOTO_BYTES } from '../providers/storage/images.js';
import { AppError } from '../utils/AppError.js';
// L3.8 multipart is not JSON: multer bounds the body; sharp validates the actual bytes.
const parse = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0, parts: 1 },
}).single('photo');
export function uploadPhoto(req, res, next) {
  parse(req, res, (error) =>
    next(
      error
        ? new AppError(
            400,
            'INVALID_PHOTO',
            'Upload one JPEG, PNG or WebP image, no larger than 8 MB.',
          )
        : undefined,
    ),
  );
}
