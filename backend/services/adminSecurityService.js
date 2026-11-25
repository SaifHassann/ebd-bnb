import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { touchSecurityUser, invalidateAuthTokens, securityNotice } from './securityHelpers.js';
import { revokeUserSessions } from './sessionService.js';
import { recordAudit } from './auditService.js';
import { deliverNotification } from './notificationService.js';
export async function resetUserTwoFactor(id, input, actor, context) {
  const notification = await mongoose.connection.transaction(async (transaction) => {
    const user = await User.findById(id).select('+twoFactor').session(transaction);
    if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found');
    if (!user.twoFactor?.enabled)
      throw new AppError(
        409,
        'TWO_FACTOR_DISABLED',
        'This user does not have two-factor authentication enabled',
      );
    user.twoFactor = undefined;
    await touchSecurityUser(user, transaction);
    await revokeUserSessions(user._id, transaction);
    await invalidateAuthTokens(user._id, transaction);
    await recordAudit(
      actor._id,
      'user.two-factor.reset',
      'user',
      id,
      input.reason,
      { twoFactorEnabled: true },
      { twoFactorEnabled: false, sessionsRevoked: 'all' },
      transaction,
    );
    return securityNotice(
      user._id,
      'Two-factor authentication reset by support',
      `Support removed your authenticator and backup codes and signed out all your devices. Reason: ${input.reason}. Sign in and set up a new authenticator. Contact support if you did not request this.`,
      transaction,
    );
  });
  context.io?.in(`user:${id}`).disconnectSockets(true);
  await deliverNotification(notification, context);
}
