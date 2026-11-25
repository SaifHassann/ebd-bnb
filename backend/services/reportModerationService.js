import mongoose from 'mongoose';
import { Report } from '../models/Report.js';
import { Review } from '../models/Review.js';
import { Listing } from '../models/Listing.js';
import { User } from '../models/User.js';
import { Message } from '../models/BookingCommunication.js';
import { pageOf, findAdminUser } from './adminReadService.js';
import { changeListingStatusInTransaction } from './adminListingService.js';
import { changeUserStatusInTransaction } from './adminUserService.js';
import { recomputeRatingSummary } from './reviewLifecycleService.js';
import { recordAudit } from './auditService.js';
import { persistNotification, deliverNotification } from './notificationService.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
const trusted = mongoose.trusted;
const models = { listing: Listing, user: User, review: Review, message: Message };
const projections = {
  listing: 'title hostId status priorStatus address.city deletedAt',
  user: 'firstName lastName email status roles',
  review: 'comment ratings direction listingId authorId subjectUserId publishedAt hiddenAt',
  message: 'body senderId conversationId kind hiddenAt createdAt',
};
const reportProjection =
  'reporterId targetType targetId bookingId reason details status resolutionNote handledBy handledAt moderation createdAt updatedAt';
export async function adminReports(query) {
  const { page, limit, ...filter } = query;
  return pageOf(Report, filter, { page, limit }, reportProjection);
}
async function findReport(id, session = null) {
  const report = await Report.findById(id).session(session);
  if (!report) throw new AppError(404, 'REPORT_NOT_FOUND', 'Report not found');
  return report;
}
export async function adminReport(id) {
  const report = await findReport(id);
  const target = await models[report.targetType]
    .findById(report.targetId)
    .select(projections[report.targetType])
    .lean();
  const reporter = await User.findById(report.reporterId).select('firstName lastName').lean();
  return { ...report.toObject(), target, reporter };
}
export async function decideReport(id, input, actor, context) {
  const outcome = await mongoose.connection.transaction(async (session) => {
    const report = await Report.findOneAndUpdate(
      { _id: id, status: 'open' },
      {
        $set: {
          status: input.status,
          resolutionNote: input.reason,
          handledBy: actor._id,
          handledAt: now(),
        },
      },
      { session, returnDocument: 'before' },
    ).lean();
    if (!report) {
      await findReport(id, session);
      throw new AppError(409, 'REPORT_HANDLED', 'This report has already been handled');
    }
    await recordAudit(
      actor._id,
      'report.decision',
      'report',
      id,
      input.reason,
      { status: report.status },
      { status: input.status, resolutionNote: input.reason },
      session,
    );
    const notification = await persistNotification(
      {
        userId: report.reporterId,
        type: 'report_updated',
        title: `Report ${input.status}`,
        body: `Your ${report.targetType} report was ${input.status}. ${input.reason}`,
        link: '/notifications',
      },
      session,
    );
    return {
      value: await Report.findById(id).select(reportProjection).session(session).lean(),
      notification,
    };
  });
  await deliverNotification(outcome.notification, context);
  return outcome.value;
}
export async function moderateReport(id, input, actor, context) {
  const outcome = await mongoose.connection.transaction(async (session) => {
    const report = await findReport(id, session);
    const apply = input.action === 'apply';
    if (Boolean(report.moderation?.active) === apply)
      throw new AppError(
        409,
        'MODERATION_CHANGED',
        apply
          ? 'This report already has an active action'
          : 'No action from this report can be restored',
      );
    // A write on the report serializes decisions and moderation without a separate operation store.
    report.moderation = {
      ...report.moderation?.toObject(),
      active: apply,
      at: now(),
      by: actor._id,
      reason: input.reason,
    };
    await report.save({ session });
    const Model = models[report.targetType];
    const target = await Model.findById(report.targetId)
      .select(`${projections[report.targetType]} +moderationReportId`)
      .session(session)
      .lean();
    if (!target) throw new AppError(404, 'TARGET_NOT_FOUND', 'Report target no longer exists');
    if (!apply && String(target.moderationReportId) !== String(report._id))
      throw new AppError(
        409,
        'MODERATION_CHANGED',
        'A later moderation decision superseded this action',
      );
    const before = ['listing', 'user'].includes(report.targetType)
      ? { status: target.status }
      : { hidden: Boolean(target.hiddenAt) };
    const notifications = [];
    let after;
    if (report.targetType === 'listing') {
      const changed = await changeListingStatusInTransaction(
        target._id,
        { suspended: apply, reason: input.reason },
        actor,
        session,
        apply ? report._id : undefined,
      );
      after = { status: changed.listing.status };
      notifications.push(changed.notification);
    } else if (report.targetType === 'user') {
      const changed = await changeUserStatusInTransaction(
        target._id,
        { status: apply ? 'suspended' : 'active', reason: input.reason },
        actor,
        session,
        apply ? report._id : undefined,
      );
      after = { status: changed.user.status };
      notifications.push(changed.notification);
    } else {
      if (apply && target.hiddenAt)
        throw new AppError(409, 'MODERATION_CHANGED', 'This content is already hidden');
      if (report.targetType === 'review' && (!target.publishedAt || target.publishedAt > now()))
        throw new AppError(409, 'REVIEW_NOT_PUBLISHED', 'Only a published review can be moderated');
      await Model.updateOne(
        { _id: target._id },
        apply
          ? { $set: { hiddenAt: now(), moderationReportId: report._id } }
          : { $unset: { hiddenAt: 1, moderationReportId: 1 } },
        { session },
      );
      after = { hidden: apply };
      if (report.targetType === 'review') {
        await recomputeRatingSummary(target.listingId, session);
        await User.updateOne(
          { _id: target.subjectUserId },
          { $unset: { 'hostStats.lastComputedAt': 1 } },
          { session },
        );
      }
      await recordAudit(
        actor._id,
        `${report.targetType}.visibility`,
        report.targetType,
        target._id,
        input.reason,
        before,
        after,
        session,
      );
    }
    if (apply) report.moderation.before = before;
    report.moderation.after = after;
    await report.save({ session });
    await recordAudit(
      actor._id,
      'report.moderation',
      'report',
      id,
      input.reason,
      { active: !apply, ...before },
      { active: apply, ...after },
      session,
    );
    return {
      value: report.toObject(),
      notifications,
      disconnect: apply && report.targetType === 'user' ? target._id : null,
    };
  });
  if (outcome.disconnect) context.io?.in(`user:${outcome.disconnect}`).disconnectSockets(true);
  for (const notification of outcome.notifications)
    await deliverNotification(notification, context);
  return outcome.value;
}
export async function userReports(id, query) {
  await findAdminUser(id);
  let filter = { reporterId: id };
  if (query.relation === 'against') {
    const [listings, reviews, messages] = await Promise.all([
      Listing.find({ hostId: id }).select('_id').lean(),
      Review.find({ authorId: id }).select('_id').lean(),
      Message.find({ senderId: id }).select('_id').lean(),
    ]);
    filter = {
      $or: [
        { targetType: 'user', targetId: id },
        ...[
          ['listing', listings],
          ['review', reviews],
          ['message', messages],
        ].map(([targetType, records]) => ({
          targetType,
          targetId: trusted({ $in: records.map((r) => r._id) }),
        })),
      ],
    };
  }
  return pageOf(Report, filter, query, reportProjection);
}
