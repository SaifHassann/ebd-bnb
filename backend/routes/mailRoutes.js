import { Router } from 'express';
import { paginationSchema } from '@ebd/shared';
import { validate } from '../middleware/validate.js';
import { list } from '../controllers/mailController.js';
export const mailRoutes = [{ method: 'get', path: '/dev/mail', controller: list }];
export function createMailRouter() {
  const router = Router();
  for (const route of mailRoutes)
    router[route.method](route.path, validate(paginationSchema, 'query'), route.controller);
  return router;
}
