import { Router } from 'express';
import {
  profileUpdateSchema,
  listingIdParamsSchema,
  paginationSchema,
  emptyQuerySchema,
} from '@ebd/shared';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { uploadPhoto } from '../middleware/upload.js';
import * as controller from '../controllers/profileController.js';
export const profileRoutes = [
  { method: 'patch', path: '/users/me', body: profileUpdateSchema, controller: controller.update },
  { method: 'put', path: '/users/me/avatar', upload: true, controller: controller.avatar },
  {
    method: 'get',
    path: '/users/:id',
    public: true,
    params: listingIdParamsSchema,
    controller: controller.detail,
  },
  {
    method: 'get',
    path: '/users/:id/listings',
    public: true,
    params: listingIdParamsSchema,
    query: paginationSchema,
    controller: controller.listings,
  },
];
export function createProfileRouter() {
  const router = Router();
  for (const route of profileRoutes)
    router[route.method](
      route.path,
      ...(!route.public ? [auth] : []),
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query ?? emptyQuerySchema, 'query'),
      ...(route.body ? [validate(route.body)] : []),
      ...(route.upload ? [uploadPhoto] : []),
      route.controller,
    );
  return router;
}
