import { Router } from 'express';
import { emptyQuerySchema, listingQuerySchema, listingIdParamsSchema } from '@ebd/shared';
import { validate } from '../middleware/validate.js';
import { list, detail } from '../controllers/listingController.js';
export const listingRoutes = [
  { method: 'get', path: '/listings', query: listingQuerySchema, controller: list },
  {
    method: 'get',
    path: '/listings/:id',
    query: emptyQuerySchema,
    params: listingIdParamsSchema,
    controller: detail,
  },
];
export function createListingRouter() {
  const router = Router();
  for (const route of listingRoutes)
    router[route.method](
      route.path,
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query, 'query'),
      route.controller,
    );
  return router;
}
