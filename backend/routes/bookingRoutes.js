import { Router } from 'express';
import {
  bookingInputSchema,
  bookingQuerySchema,
  idempotencyHeadersSchema,
  decisionSchema,
  emptyBodySchema,
  emptyQuerySchema,
  listingIdParamsSchema,
  cancellationSchema,
  paginationSchema,
} from '@ebd/shared';
import { auth, requireVerified, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/bookingController.js';
import * as payments from '../controllers/paymentController.js';
import { simulatedParamsSchema, testCardSchema } from '@ebd/shared';
export const bookingRoutes = [
  {
    method: 'get',
    path: '/payments',
    query: paginationSchema,
    controller: controller.paymentHistory,
  },
  {
    method: 'get',
    path: '/bookings/:id/receipt',
    params: listingIdParamsSchema,
    controller: controller.receipt,
  },
  {
    method: 'get',
    path: '/bookings/:id/cancellation',
    params: listingIdParamsSchema,
    controller: controller.preview,
  },
  {
    method: 'post',
    path: '/bookings/:id/cancellation',
    params: listingIdParamsSchema,
    body: cancellationSchema,
    controller: controller.cancellation,
  },
  {
    method: 'post',
    path: '/bookings/:id/payment',
    params: listingIdParamsSchema,
    verified: true,
    idempotent: true,
    body: emptyBodySchema,
    controller: payments.initiate,
  },
  {
    method: 'post',
    path: '/payments/simulated/:paymentId/confirmation',
    params: simulatedParamsSchema,
    verified: true,
    body: testCardSchema,
    controller: payments.simulated,
  },
  {
    method: 'post',
    path: '/bookings',
    verified: true,
    idempotent: true,
    body: bookingInputSchema,
    controller: controller.create,
  },
  { method: 'get', path: '/bookings', query: bookingQuerySchema, controller: controller.list },
  {
    method: 'get',
    path: '/bookings/:id',
    params: listingIdParamsSchema,
    controller: controller.detail,
  },
  {
    method: 'post',
    path: '/bookings/:id/decision',
    params: listingIdParamsSchema,
    role: 'host',
    verified: true,
    body: decisionSchema,
    controller: controller.decision,
  },
  {
    method: 'post',
    path: '/bookings/:id/withdrawal',
    params: listingIdParamsSchema,
    verified: true,
    body: emptyBodySchema,
    controller: controller.withdrawal,
  },
];
export function createBookingRouter() {
  const router = Router();
  for (const route of bookingRoutes)
    router[route.method](
      route.path,
      auth,
      ...(route.verified ? [requireVerified] : []),
      ...(route.role ? [requireRole(route.role)] : []),
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query ?? emptyQuerySchema, 'query'),
      ...(route.idempotent ? [validate(idempotencyHeadersSchema, 'headers')] : []),
      ...(route.body ? [validate(route.body)] : []),
      route.controller,
    );
  return router;
}
