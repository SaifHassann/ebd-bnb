import { Router } from 'express';
import {
  quoteQuerySchema,
  calendarQuerySchema,
  destinationsQuerySchema,
  emptyQuerySchema,
  listingQuerySchema,
  listingIdParamsSchema,
  draftListingSchema,
  paginationSchema,
  emptyBodySchema,
} from '@ebd/shared';
import { validate } from '../middleware/validate.js';
import { auth, requireVerified } from '../middleware/auth.js';
import {
  destinations,
  calendar,
  quote,
  list,
  detail,
  create,
  update,
  remove,
  own,
  ownDetail,
} from '../controllers/listingController.js';
export const listingRoutes = [
  {
    method: 'post',
    path: '/listings',
    query: emptyQuerySchema,
    body: draftListingSchema,
    controller: create,
    protected: true,
  },
  {
    method: 'patch',
    path: '/listings/:id',
    query: emptyQuerySchema,
    params: listingIdParamsSchema,
    body: draftListingSchema,
    controller: update,
    protected: true,
  },
  {
    method: 'delete',
    path: '/listings/:id',
    query: emptyQuerySchema,
    params: listingIdParamsSchema,
    body: emptyBodySchema,
    controller: remove,
    protected: true,
  },
  {
    method: 'get',
    path: '/hosting/listings',
    query: paginationSchema,
    controller: own,
    protected: true,
  },
  {
    method: 'get',
    path: '/hosting/listings/:id',
    query: emptyQuerySchema,
    params: listingIdParamsSchema,
    controller: ownDetail,
    protected: true,
  },
  {
    method: 'get',
    path: '/listings/destinations',
    query: destinationsQuerySchema,
    controller: destinations,
  },
  {
    method: 'get',
    path: '/listings/:id/calendar',
    query: calendarQuerySchema,
    params: listingIdParamsSchema,
    controller: calendar,
  },
  {
    method: 'get',
    path: '/listings/:id/quote',
    query: quoteQuerySchema,
    params: listingIdParamsSchema,
    controller: quote,
  },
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
      ...(route.protected ? [auth, requireVerified] : []),
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query, 'query'),
      ...(route.body ? [validate(route.body)] : []),
      route.controller,
    );
  return router;
}
