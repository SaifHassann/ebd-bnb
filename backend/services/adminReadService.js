import { deviceDto } from '../utils/deviceDto.js';
import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { Listing } from '../models/Listing.js';
import { Session } from '../models/Session.js';
import { AdminNote } from '../models/AdminNote.js';
import { AuditLog } from '../models/AuditLog.js';
import { selfUserProjection, selfUser } from '../utils/userDto.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
const trusted = mongoose.trusted;
const literalSearch = (q) =>
  trusted({ $regex: q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' });
export async function pageOf(Model, filter, { page, limit }, projection) {
  const [data, total] = await Promise.all([
    Model.find(filter)
      .select(projection)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Model.countDocuments(filter),
  ]);
  return { data, page, limit, total };
}
export async function findAdminUser(id, transaction = null) {
  const user = await User.findById(id)
    .select(`${selfUserProjection} +suspendedReason +googleId +twoFactor`)
    .session(transaction);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
  return user;
}
export async function getAdminUser(id) {
  const user = await findAdminUser(id);
  return {
    ...selfUser(user),
    suspendedReason: user.suspendedReason,
    security: {
      twoFactorEnabled: Boolean(user.twoFactor?.enabled),
      googleLinked: Boolean(user.googleId),
    },
  };
}
export async function listAdminUsers(query) {
  const filter = {};
  if (query.role) filter.roles = query.role;
  if (query.status) filter.status = query.status;
  if (query.q)
    filter.$or = ['firstName', 'lastName', 'email'].map((field) => ({
      [field]: literalSearch(query.q),
    }));
  const result = await pageOf(User, filter, query, selfUserProjection);
  return { ...result, data: result.data.map(selfUser) };
}
export async function listAdminListings(query) {
  const filter = { deletedAt: null };
  if (query.hostId) filter.hostId = query.hostId;
  if (query.status) filter.status = query.status;
  if (query.q) filter.title = literalSearch(query.q);
  return pageOf(
    Listing,
    filter,
    query,
    'title hostId status priorStatus +suspendedReason address.city pricing.pricePerNight createdAt',
  );
}
export async function listAdminSessions(id, query) {
  await findAdminUser(id);
  const result = await pageOf(
    Session,
    { userId: id, revokedAt: null, expiresAt: trusted({ $gt: now() }) },
    query,
    'userAgent ip startedAt lastUsedAt authenticatedAt expiresAt createdAt',
  );
  return {
    ...result,
    data: result.data.map((value) => ({ ...deviceDto(value), userAgent: value.userAgent })),
  };
}
export async function listAdminNotes(id, query) {
  await findAdminUser(id);
  return pageOf(AdminNote, { userId: id }, query, 'actorId text createdAt');
}
export async function listAuditLogs({ page, limit, ...filter }) {
  return pageOf(
    AuditLog,
    filter,
    { page, limit },
    'actorId action targetType targetId reason before after createdAt',
  );
}
