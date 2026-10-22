import { Router } from 'express';
import { modeSchema } from '@ebd/shared';
import { mode } from '../controllers/userModeController.js';
import {
  emptyQuerySchema,
  emptyBodySchema,
  registerSchema,
  loginSchema,
  tokenConfirmationSchema,
  resetConfirmationSchema,
  emailRequestSchema,
} from '@ebd/shared';
import { validate } from '../middleware/validate.js';
import { auth } from '../middleware/auth.js';
import { authRateLimit } from '../middleware/rateLimits.js';
import * as controller from '../controllers/authController.js';
export const authRoutes = [
  { method: 'patch', path: '/users/me/mode', body: modeSchema, controller: mode, protected: true },
  {
    method: 'post',
    path: '/auth/register',
    body: registerSchema,
    controller: controller.register,
    limit: [10, 3600000],
  },
  {
    method: 'post',
    path: '/auth/login',
    body: loginSchema,
    controller: controller.login,
    limit: [10, 60000],
  },
  {
    method: 'post',
    path: '/auth/refresh',
    body: emptyBodySchema,
    controller: controller.refresh,
    limit: [60, 60000],
  },
  {
    method: 'post',
    path: '/auth/logout',
    body: emptyBodySchema,
    controller: controller.logout,
    protected: true,
  },
  { method: 'get', path: '/auth/me', controller: controller.me, protected: true },
  {
    method: 'post',
    path: '/auth/email-verification',
    body: emptyBodySchema,
    controller: controller.resend,
    protected: true,
  },
  {
    method: 'post',
    path: '/auth/email-verification/confirmation',
    body: tokenConfirmationSchema,
    controller: controller.verify,
    limit: [20, 60000],
  },
  {
    method: 'post',
    path: '/auth/password-reset',
    body: emailRequestSchema,
    controller: controller.requestReset,
    limit: [5, 3600000],
  },
  {
    method: 'post',
    path: '/auth/password-reset/confirmation',
    body: resetConfirmationSchema,
    controller: controller.confirmReset,
    limit: [20, 60000],
  },
];
export function createAuthRouter() {
  const router = Router();
  for (const route of authRoutes)
    router[route.method](
      route.path,
      validate(emptyQuerySchema, 'query'),
      ...(route.limit ? [authRateLimit(...route.limit)] : []),
      ...(route.protected ? [auth] : []),
      ...(route.body ? [validate(route.body)] : []),
      route.controller,
    );
  return router;
}
