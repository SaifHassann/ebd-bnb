import { createLocalStorage } from './local.js';
import { createCloudinaryStorage } from './cloudinary.js';
import { AppError } from '../../utils/AppError.js';
export function createStorage(env) {
  if (env.CLOUDINARY_URL) return createCloudinaryStorage(env.CLOUDINARY_URL);
  if (env.NODE_ENV === 'production')
    throw new AppError(
      403,
      'UPLOADS_DISABLED',
      'Photo uploads need Cloudinary on this deployment.',
    );
  return createLocalStorage();
}
