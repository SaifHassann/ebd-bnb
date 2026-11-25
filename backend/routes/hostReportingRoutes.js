import { Router } from 'express';
import {
  earningsQuerySchema,
  insightsQuerySchema,
  payoutPreferencesSchema,
  emptyQuerySchema,
} from '@ebd/shared';
import { auth, requireRole, requireVerified } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/reportingController.js';
export const hostReportingRoutes = [
  { method: 'get', path: '/hosting/today', query: emptyQuerySchema, controller: controller.today },
  {
    method: 'get',
    path: '/hosting/earnings',
    query: earningsQuerySchema,
    controller: controller.earnings,
  },
  {
    method: 'get',
    path: '/hosting/earnings.csv',
    query: earningsQuerySchema,
    controller: controller.earningsCsv,
  },
  {
    method: 'get',
    path: '/hosting/insights',
    query: insightsQuerySchema,
    controller: controller.insights,
  },
  {
    method: 'get',
    path: '/hosting/insights.csv',
    query: insightsQuerySchema,
    controller: controller.insightsCsv,
  },
  {
    method: 'get',
    path: '/hosting/payouts',
    query: emptyQuerySchema,
    controller: controller.payouts,
  },
  {
    method: 'patch',
    path: '/hosting/payouts',
    query: emptyQuerySchema,
    body: payoutPreferencesSchema,
    controller: controller.savePayouts,
  },
].map((route) => ({ ...route, role: 'host' }));
export function createHostReportingRouter() {
  const router = Router();
  for (const route of hostReportingRoutes)
    router[route.method](
      route.path,
      auth,
      requireVerified,
      requireRole('host'),
      validate(route.query, 'query'),
      ...(route.body ? [validate(route.body)] : []),
      route.controller,
    );
  return router;
}
