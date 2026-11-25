import { Router } from 'express';
import { emptyQuerySchema } from '@ebd/shared';
import { health, diagnostics, config } from '../controllers/platformController.js';
import { validate } from '../middleware/validate.js';

export const platformRoutes = [
  { method: 'get', path: '/health', controller: health },
  { method: 'get', path: '/diagnostics', controller: diagnostics },
  { method: 'get', path: '/config', controller: config },
];
export function createPlatformRouter() {
  const router = Router();
  for (const route of platformRoutes)
    router[route.method](route.path, validate(emptyQuerySchema, 'query'), route.controller);
  return router;
}
