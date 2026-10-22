import { AppError } from '../utils/AppError.js';
export function notFound() {
  throw new AppError(404, 'NOT_FOUND', 'Resource not found');
}
