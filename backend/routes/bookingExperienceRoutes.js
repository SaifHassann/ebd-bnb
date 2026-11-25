import { Router } from 'express';
import {
  guidebookSchema,
  reportSchema,
  messageSchema,
  messagesQuerySchema,
  notificationReadSchema,
  paginationSchema,
  listingIdParamsSchema,
  emptyQuerySchema,
  conversationInputSchema,
  conversationsQuerySchema,
  notificationPreferencesSchema,
} from '@ebd/shared';
import { auth, requireVerified, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authRateLimit } from '../middleware/rateLimits.js';
import * as controller from '../controllers/bookingExperienceController.js';
import * as messaging from '../controllers/messagingController.js';
export const bookingExperienceRoutes = [
  {
    method: 'get',
    path: '/conversations',
    query: conversationsQuerySchema,
    controller: messaging.list,
  },
  {
    method: 'post',
    path: '/conversations',
    verified: true,
    messageLimit: true,
    body: conversationInputSchema,
    controller: messaging.create,
  },
  {
    method: 'get',
    path: '/conversations/:id',
    params: listingIdParamsSchema,
    controller: messaging.detail,
  },
  {
    method: 'post',
    path: '/conversations/:id/read',
    params: listingIdParamsSchema,
    body: emptyQuerySchema,
    controller: messaging.read,
  },
  { method: 'get', path: '/users/me/notification-preferences', controller: messaging.preferences },
  {
    method: 'patch',
    path: '/users/me/notification-preferences',
    body: notificationPreferencesSchema,
    controller: messaging.savePreferences,
  },
  {
    method: 'get',
    path: '/hosting/listings/:id/guidebook',
    params: listingIdParamsSchema,
    verified: true,
    access: 'owner-or-admin',
    controller: controller.guidebook,
  },
  {
    method: 'put',
    path: '/listings/:id/guidebook',
    params: listingIdParamsSchema,
    verified: true,
    access: 'owner-or-admin',
    body: guidebookSchema,
    controller: controller.saveGuidebook,
  },
  {
    method: 'get',
    path: '/bookings/:id/guest-reviews',
    params: listingIdParamsSchema,
    role: 'host',
    verified: true,
    query: paginationSchema,
    controller: controller.guestReviews,
  },
  {
    method: 'get',
    path: '/conversations/:id/messages',
    params: listingIdParamsSchema,
    query: messagesQuerySchema,
    controller: controller.messages,
  },
  {
    method: 'post',
    path: '/conversations/:id/messages',
    params: listingIdParamsSchema,
    verified: true,
    messageLimit: true,
    body: messageSchema,
    controller: controller.sendMessage,
  },
  {
    method: 'get',
    path: '/notifications',
    query: paginationSchema,
    controller: controller.notifications,
  },
  { method: 'get', path: '/notifications/unread-count', controller: controller.unreadCount },
  {
    method: 'post',
    path: '/notifications/read',
    body: notificationReadSchema,
    controller: controller.readNotifications,
  },
  {
    method: 'post',
    path: '/reports',
    verified: true,
    body: reportSchema,
    controller: controller.report,
  },
];
export function createBookingExperienceRouter() {
  const router = Router();
  const limiter = authRateLimit(30, 60000, (req) => String(req.auth.user._id));
  for (const route of bookingExperienceRoutes)
    router[route.method](
      route.path,
      auth,
      ...(route.verified ? [requireVerified] : []),
      ...(route.role ? [requireRole(route.role)] : []),
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query ?? emptyQuerySchema, 'query'),
      ...(route.body ? [validate(route.body)] : []),
      ...(route.messageLimit ? [limiter] : []),
      route.controller,
    );
  return router;
}
