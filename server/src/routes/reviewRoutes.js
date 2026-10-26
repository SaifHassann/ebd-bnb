import { Router } from 'express';
import {
  paginationSchema,
  hostingReviewsQuerySchema,
  reviewSchema,
  reviewResponseSchema,
  listingIdParamsSchema,
  emptyQuerySchema,
} from '@ebd/shared';
import { auth, requireVerified, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/reviewController.js';
export const reviewRoutes = [
  {
    method: 'get',
    path: '/listings/:id/reviews',
    public: true,
    params: listingIdParamsSchema,
    query: paginationSchema,
    controller: controller.listing,
  },
  {
    method: 'get',
    path: '/users/:id/reviews',
    public: true,
    params: listingIdParamsSchema,
    query: paginationSchema,
    controller: controller.user,
  },
  {
    method: 'get',
    path: '/bookings/:id/reviews',
    params: listingIdParamsSchema,
    controller: controller.status,
  },
  {
    method: 'post',
    path: '/bookings/:id/reviews',
    params: listingIdParamsSchema,
    body: reviewSchema,
    controller: controller.submit,
  },
  {
    method: 'post',
    path: '/reviews/:id/response',
    role: 'host',
    params: listingIdParamsSchema,
    body: reviewResponseSchema,
    controller: controller.response,
  },
  {
    method: 'get',
    path: '/hosting/reviews',
    role: 'host',
    query: hostingReviewsQuerySchema,
    controller: controller.hosting,
  },
];
export function createReviewRouter() {
  const router = Router();
  for (const route of reviewRoutes)
    router[route.method](
      route.path,
      ...(!route.public ? [auth, requireVerified] : []),
      ...(route.role ? [requireRole(route.role)] : []),
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query ?? emptyQuerySchema, 'query'),
      ...(route.body ? [validate(route.body)] : []),
      route.controller,
    );
  return router;
}
