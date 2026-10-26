import { Router } from 'express';
import {
  quickReplySchema,
  quickReplyPreviewSchema,
  scheduledMessageSchema,
  scheduledMessageCreateSchema,
  scheduledMessagesQuerySchema,
  paginationSchema,
  listingIdParamsSchema,
  emptyQuerySchema,
} from '@ebd/shared';
import { auth, requireVerified, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/hostMessagingController.js';
export const hostMessagingRoutes = [
  {
    method: 'get',
    path: '/hosting/quick-replies',
    query: paginationSchema,
    controller: controller.listReplies,
  },
  {
    method: 'post',
    path: '/hosting/quick-replies',
    body: quickReplySchema,
    controller: controller.createReply,
  },
  {
    method: 'patch',
    path: '/hosting/quick-replies/:id',
    params: listingIdParamsSchema,
    body: quickReplySchema,
    controller: controller.updateReply,
  },
  {
    method: 'delete',
    path: '/hosting/quick-replies/:id',
    params: listingIdParamsSchema,
    body: emptyQuerySchema,
    controller: controller.deleteReply,
  },
  {
    method: 'post',
    path: '/hosting/quick-replies/:id/preview',
    params: listingIdParamsSchema,
    body: quickReplyPreviewSchema,
    controller: controller.previewReply,
  },
  {
    method: 'get',
    path: '/hosting/scheduled-messages',
    query: scheduledMessagesQuerySchema,
    controller: controller.listScheduled,
  },
  {
    method: 'post',
    path: '/hosting/scheduled-messages/preview',
    body: scheduledMessageSchema,
    controller: controller.previewScheduled,
  },
  {
    method: 'post',
    path: '/hosting/scheduled-messages',
    body: scheduledMessageCreateSchema,
    controller: controller.createScheduled,
  },
  {
    method: 'delete',
    path: '/hosting/scheduled-messages/:id',
    params: listingIdParamsSchema,
    body: emptyQuerySchema,
    controller: controller.cancelScheduled,
  },
].map((route) => ({ ...route, role: 'host', verified: true }));
export function createHostMessagingRouter() {
  const router = Router();
  for (const route of hostMessagingRoutes)
    router[route.method](
      route.path,
      auth,
      requireVerified,
      requireRole('host'),
      ...(route.params ? [validate(route.params, 'params')] : []),
      validate(route.query ?? emptyQuerySchema, 'query'),
      ...(route.body ? [validate(route.body)] : []),
      route.controller,
    );
  return router;
}
