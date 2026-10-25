import { listingReviewSchema } from '@ebd/shared';
import { userBookingsQuerySchema } from '@ebd/shared';
import { adminUserBookings } from '../controllers/bookingExperienceController.js';
import { reviews, review } from '../controllers/hostingController.js';
import { Router } from 'express';
import {
  adminListingsQuerySchema,
  adminUsersQuerySchema,
  auditQuerySchema,
  emptyQuerySchema,
  listingIdParamsSchema,
  listingStatusSchema,
  noteSchema,
  paginationSchema,
  reasonBodySchema,
  sessionParamsSchema,
  settingsSchema,
  userStatusSchema,
} from '@ebd/shared';
import * as controller from '../controllers/adminController.js';
import { auth, requireRole, requireVerified } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
export const adminRoutes = [
  {
    method: 'get',
    path: '/admin/users/:id/bookings',
    role: 'admin',
    params: listingIdParamsSchema,
    query: userBookingsQuerySchema,
    controller: adminUserBookings,
  },
  {
    method: 'get',
    path: '/admin/listing-reviews',
    role: 'admin',
    query: paginationSchema,
    controller: reviews,
  },
  {
    method: 'post',
    path: '/admin/listing-reviews/:id/decision',
    role: 'admin',
    query: emptyQuerySchema,
    params: listingIdParamsSchema,
    body: listingReviewSchema,
    controller: review,
  },
  {
    method: 'get',
    path: '/admin/users',
    role: 'admin',
    query: adminUsersQuerySchema,
    controller: controller.users,
  },
  {
    method: 'get',
    path: '/admin/users/:id',
    role: 'admin',
    query: emptyQuerySchema,
    controller: controller.user,
    params: listingIdParamsSchema,
  },
  {
    method: 'patch',
    path: '/admin/users/:id',
    role: 'admin',
    query: emptyQuerySchema,
    controller: controller.status,
    body: userStatusSchema,
    params: listingIdParamsSchema,
  },
  {
    method: 'get',
    path: '/admin/users/:id/sessions',
    role: 'admin',
    query: paginationSchema,
    controller: controller.sessions,
    params: listingIdParamsSchema,
  },
  {
    method: 'delete',
    path: '/admin/users/:id/sessions',
    role: 'admin',
    query: emptyQuerySchema,
    controller: controller.signOutAll,
    body: reasonBodySchema,
    params: listingIdParamsSchema,
  },
  {
    method: 'delete',
    path: '/admin/users/:id/sessions/:sessionId',
    role: 'admin',
    query: emptyQuerySchema,
    controller: controller.signOutDevice,
    body: reasonBodySchema,
    params: sessionParamsSchema,
  },
  {
    method: 'get',
    path: '/admin/users/:id/notes',
    role: 'admin',
    query: paginationSchema,
    controller: controller.notes,
    params: listingIdParamsSchema,
  },
  {
    method: 'post',
    path: '/admin/users/:id/notes',
    role: 'admin',
    query: emptyQuerySchema,
    controller: controller.addNote,
    body: noteSchema,
    params: listingIdParamsSchema,
  },
  {
    method: 'post',
    path: '/admin/users/:id/password-reset',
    role: 'admin',
    query: emptyQuerySchema,
    controller: controller.reset,
    body: reasonBodySchema,
    params: listingIdParamsSchema,
  },
  {
    method: 'get',
    path: '/admin/listings',
    role: 'admin',
    query: adminListingsQuerySchema,
    controller: controller.listings,
  },
  {
    method: 'patch',
    path: '/admin/listings/:id',
    role: 'admin',
    query: emptyQuerySchema,
    controller: controller.listingStatus,
    body: listingStatusSchema,
    params: listingIdParamsSchema,
  },
  {
    method: 'get',
    path: '/admin/audit-logs',
    role: 'admin',
    query: auditQuerySchema,
    controller: controller.audit,
  },
  {
    method: 'get',
    path: '/admin/settings',
    role: 'admin',
    query: emptyQuerySchema,
    controller: controller.settings,
  },
  {
    method: 'patch',
    path: '/admin/settings',
    role: 'admin',
    query: emptyQuerySchema,
    controller: controller.saveSettings,
    body: settingsSchema,
  },
];
export function createAdminRouter() {
  const router = Router();
  router.use('/admin', auth, requireRole('admin'), requireVerified);
  for (const route of adminRoutes)
    router[route.method](
      route.path,
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query, 'query'),
      ...(route.body ? [validate(route.body)] : []),
      route.controller,
    );
  return router;
}
