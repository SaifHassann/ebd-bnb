import { hostToday } from '../services/hostTodayService.js';
import {
  hostEarnings,
  hostInsights,
  payoutPreferences,
  savePayoutPreferences,
} from '../services/hostReportingService.js';
import { adminAnalytics } from '../services/adminAnalyticsService.js';
import * as bookings from '../services/adminBookingService.js';
import * as reports from '../services/reportModerationService.js';
import { cancellationPreview, cancelBooking } from '../services/cancellationService.js';
import { csv } from '../utils/reporting.js';
const columns = (keys) => keys.map((key) => ({ key, label: key }));
const sendCsv = (res, name, keys, rows) =>
  res
    .status(200)
    .type('text/csv')
    .attachment(name)
    .send(csv(columns(keys), rows));
export async function today(req, res) {
  res.json(await hostToday(req.auth.user, req.app.locals));
}
export async function earnings(req, res) {
  res.json(await hostEarnings(req.validated.query, req.auth.user, req.app.locals));
}
export async function earningsCsv(req, res) {
  const result = await hostEarnings(req.validated.query, req.auth.user, req.app.locals, true);
  sendCsv(
    res,
    `earnings-${result.year}.csv`,
    [
      'code',
      'title',
      'checkIn',
      'checkOut',
      'currency',
      'gross',
      'adjustments',
      'upcoming',
      'pending',
      'available',
      'paid_out',
      'net',
    ],
    result.rows,
  );
}
export async function insights(req, res) {
  res.json(await hostInsights(req.validated.query, req.auth.user, req.app.locals));
}
export async function insightsCsv(req, res) {
  const result = await hostInsights(req.validated.query, req.auth.user, req.app.locals, true);
  sendCsv(
    res,
    `insights-${result.from}-${result.to}.csv`,
    [
      'title',
      'bookedNights',
      'blockedNights',
      'bookableNights',
      'occupancy',
      'views',
      'bookings',
      'conversions',
      'conversion',
      'accommodation',
      'averageNightlyRate',
      'reviewCount',
      'rating',
    ],
    result.rows,
  );
}
export async function payouts(req, res) {
  res.json(await payoutPreferences(req.auth.user));
}
export async function savePayouts(req, res) {
  res.json(await savePayoutPreferences(req.validated.body, req.auth.user));
}
export async function analytics(req, res) {
  res.json(await adminAnalytics(req.validated.query, req.app.locals));
}
export async function stats(req, res) {
  res.json(await adminAnalytics({}, req.app.locals));
}
export async function analyticsCsv(req, res) {
  const result = await adminAnalytics(req.validated.query, req.app.locals);
  sendCsv(
    res,
    `analytics-${result.from}-${result.to}.csv`,
    ['date', 'bookings', 'confirmed', 'cancellations', 'gmv', 'refunds', 'net', 'hostNet', 'views'],
    result.series,
  );
}
export async function adminBookings(req, res) {
  res.json(await bookings.adminBookings(req.validated.query, req.auth.user, req.app.locals));
}
export async function adminBooking(req, res) {
  res.json(await bookings.adminBooking(req.validated.params.id, req.auth.user, req.app.locals));
}
export async function adminUserPayments(req, res) {
  res.json(
    await bookings.adminUserPayments(
      req.validated.params.id,
      req.validated.query,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function refund(req, res) {
  res
    .status(201)
    .json(
      await bookings.goodwillRefund(
        req.validated.params.id,
        req.validated.body,
        req.auth.user,
        req.app.locals,
      ),
    );
}
export async function adminCancellationPreview(req, res) {
  res.json(
    await cancellationPreview(req.validated.params.id, req.auth.user, req.app.locals, {
      admin: true,
    }),
  );
}
export async function adminCancellation(req, res) {
  res.json(
    await cancelBooking(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
      req.app.locals,
      { admin: true },
    ),
  );
}
export async function adminReports(req, res) {
  res.json(await reports.adminReports(req.validated.query));
}
export async function adminReport(req, res) {
  res.json(await reports.adminReport(req.validated.params.id));
}
export async function reportDecision(req, res) {
  res.json(
    await reports.decideReport(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function reportModeration(req, res) {
  res.json(
    await reports.moderateReport(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function userReports(req, res) {
  res.json(await reports.userReports(req.validated.params.id, req.validated.query));
}
