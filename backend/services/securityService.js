import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { passwordIssues } from '@ebd/shared';
import { Session } from '../models/Session.js';
import { AppError } from '../utils/AppError.js';
import { now } from '../utils/clock.js';
import { deviceDto } from '../utils/deviceDto.js';
import { verifiedGoogle } from './googleAuthService.js';
import { deliverNotification } from './notificationService.js';
import {
  securityUser,
  touchSecurityUser,
  consumeFactor,
  revokeOtherSessions,
  disconnectFamilies,
  invalidateAuthTokens,
  securityNotice,
} from './securityHelpers.js';
export async function getSecurity(auth) {
  const user = await securityUser(auth.user._id);
  return {
    hasPassword: Boolean(user.password),
    googleLinked: Boolean(user.googleId),
    twoFactorEnabled: Boolean(user.twoFactor?.enabled),
    backupCodesRemaining: user.twoFactor?.enabled ? user.twoFactor.backupCodeHashes.length : 0,
    recentlyAuthenticated: now() - auth.authenticatedAt < 600000,
  };
}
export async function verifyAccountIdentity(user, input, google, env) {
  const valid = google
    ? Boolean(user.googleId) && user.googleId === google.sub
    : Boolean(user.password) && (await bcrypt.compare(input.password, user.password));
  if (!valid)
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Your identity could not be confirmed');
  if (user.twoFactor?.enabled && !(await consumeFactor(user, input.code, env)))
    throw new AppError(
      401,
      'INVALID_TWO_FACTOR_CODE',
      'Enter a valid authenticator or backup code',
    );
}
export async function reauthenticate(input, auth, context) {
  const google = input.credential ? await verifiedGoogle(input.credential, context) : null;
  await mongoose.connection.transaction(async (transaction) => {
    const user = await securityUser(auth.user._id, transaction);
    await verifyAccountIdentity(user, input, google, context.env);
    await touchSecurityUser(user, transaction);
    const result = await Session.updateOne(
      {
        userId: user._id,
        familyId: auth.familyId,
        revokedAt: null,
        expiresAt: mongoose.trusted({ $gt: now() }),
      },
      { $set: { authenticatedAt: now() } },
      { session: transaction },
    );
    if (!result.matchedCount) throw new AppError(401, 'SESSION_REVOKED', 'Please sign in again');
  });
  return { message: 'Identity confirmed. You can continue your security change.' };
}
export async function changePassword(input, auth, context) {
  const passwordHash = await bcrypt.hash(input.password, 12);
  const result = await mongoose.connection.transaction(async (transaction) => {
    const user = await securityUser(auth.user._id, transaction);
    if (!user.password)
      throw new AppError(
        409,
        'PASSWORD_RESET_REQUIRED',
        'Set your first password through the password-reset email',
      );
    if (!(await bcrypt.compare(input.currentPassword, user.password)))
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Your current password is incorrect');
    const issues = passwordIssues(input.password, user.email);
    if (issues.length)
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Please check your new password',
        issues.map((message) => ({ path: 'password', message })),
      );
    user.password = passwordHash;
    await touchSecurityUser(user, transaction);
    await invalidateAuthTokens(user._id, transaction);
    return {
      families: await revokeOtherSessions(user._id, auth.familyId, transaction),
      notification: await securityNotice(
        user._id,
        'Your password was changed',
        'Your password was changed and other devices were signed out. If this was not you, reset your password immediately.',
        transaction,
      ),
    };
  });
  disconnectFamilies(result.families, context);
  await deliverNotification(result.notification, context);
  return { message: 'Password changed. Other devices were signed out.' };
}
export async function listOwnSessions(auth, { page, limit }) {
  const filter = {
    userId: auth.user._id,
    revokedAt: null,
    expiresAt: mongoose.trusted({ $gt: now() }),
  };
  const [sessions, total] = await Promise.all([
    Session.find(filter)
      .sort({ lastUsedAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Session.countDocuments(filter),
  ]);
  return { data: sessions.map((session) => deviceDto(session, auth.familyId)), page, limit, total };
}
export async function revokeOwnSession(id, auth, context) {
  const familyId = await mongoose.connection.transaction(async (transaction) => {
    const user = await securityUser(auth.user._id, transaction);
    await touchSecurityUser(user, transaction);
    const session = await Session.findOne({ _id: id, userId: user._id }).session(transaction);
    if (!session) throw new AppError(404, 'SESSION_NOT_FOUND', 'Session not found');
    await Session.updateMany(
      { userId: user._id, familyId: session.familyId, revokedAt: null },
      { $set: { revokedAt: now() } },
      { session: transaction },
    );
    return session.familyId;
  });
  disconnectFamilies([familyId], context);
  return { current: familyId === auth.familyId };
}
export async function revokeOthers(auth, context) {
  const families = await mongoose.connection.transaction(async (transaction) => {
    const user = await securityUser(auth.user._id, transaction);
    await touchSecurityUser(user, transaction);
    return revokeOtherSessions(user._id, auth.familyId, transaction);
  });
  disconnectFamilies(families, context);
}
