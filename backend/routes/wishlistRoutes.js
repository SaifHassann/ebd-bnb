import { Router } from 'express';
import {
  paginationSchema,
  sharedWishlistQuerySchema,
  wishlistSchema,
  wishlistListingParamsSchema,
  listingIdParamsSchema,
  emptyQuerySchema,
  emptyBodySchema,
} from '@ebd/shared';
import { auth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/wishlistController.js';
export const wishlistRoutes = [
  {
    method: 'get',
    path: '/shared-wishlists',
    public: true,
    query: sharedWishlistQuerySchema,
    controller: controller.shared,
  },
  {
    method: 'post',
    path: '/wishlists/:id/share',
    params: listingIdParamsSchema,
    body: emptyBodySchema,
    controller: controller.share,
  },
  {
    method: 'delete',
    path: '/wishlists/:id/share',
    params: listingIdParamsSchema,
    body: emptyBodySchema,
    controller: controller.revokeShare,
  },
  { method: 'get', path: '/wishlists', query: paginationSchema, controller: controller.list },
  { method: 'post', path: '/wishlists', body: wishlistSchema, controller: controller.create },
  {
    method: 'get',
    path: '/wishlists/:id',
    params: listingIdParamsSchema,
    query: paginationSchema,
    controller: controller.detail,
  },
  {
    method: 'patch',
    path: '/wishlists/:id',
    params: listingIdParamsSchema,
    body: wishlistSchema,
    controller: controller.rename,
  },
  {
    method: 'delete',
    path: '/wishlists/:id',
    params: listingIdParamsSchema,
    body: emptyBodySchema,
    controller: controller.remove,
  },
  {
    method: 'put',
    path: '/wishlists/:id/listings/:listingId',
    params: wishlistListingParamsSchema,
    body: emptyBodySchema,
    controller: controller.addListing,
  },
  {
    method: 'delete',
    path: '/wishlists/:id/listings/:listingId',
    params: wishlistListingParamsSchema,
    body: emptyBodySchema,
    controller: controller.removeListing,
  },
];
export function createWishlistRouter() {
  const router = Router();
  for (const route of wishlistRoutes)
    router[route.method](
      route.path,
      ...(!route.public ? [auth] : []),
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query ?? emptyQuerySchema, 'query'),
      ...(route.body ? [validate(route.body)] : []),
      route.controller,
    );
  return router;
}
