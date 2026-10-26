import { User } from '../models/User.js';
import { AuthToken } from '../models/AuthToken.js';
import { Session } from '../models/Session.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
import { assertActive } from './sessionService.js';
import { persistNotification } from './notificationService.js';
import { backupHash, decryptSecret, validTotp } from '../utils/twoFactorCrypto.js';
import mongoose from 'mongoose';
export async function securityUser(id, transaction) {
  const user = await User.findById(id)
    .select('+passwordHash +googleId +twoFactor')
    .session(transaction ?? null);
  assertActive(user);
  return user;
}
export async function touchSecurityUser(user, transaction) {
  // Serialize credential changes, challenges and session creation on the account document.
  user.updatedAt = now();
  user.markModified('updatedAt');
  await user.save({ session: transaction });
}
export async function invalidateAuthTokens(userId, transaction) {
  await AuthToken.updateMany(
    { userId, usedAt: null },
    { $set: { usedAt: now() } },
    { session: transaction },
  );
}
export async function revokeOtherSessions(userId, familyId, transaction) {
  const families = await Session.distinct('familyId', {
    userId,
    familyId: mongoose.trusted({ $ne: familyId }),
    revokedAt: null,
  }).session(transaction);
  await Session.updateMany(
    { userId, familyId: mongoose.trusted({ $ne: familyId }), revokedAt: null },
    { $set: { revokedAt: now() } },
    { session: transaction },
  );
  return families;
}
export function disconnectFamilies(families, context) {
  for (const family of families) context.io?.in(`session:${family}`).disconnectSockets(true);
}
export const securityNotice = (userId, title, body, transaction) =>
  persistNotification(
    { userId, type: 'security_alert', title, body, link: '/account/login-security' },
    transaction,
  );
export async function consumeFactor(user, code, env, { totpOnly = false } = {}) {
  if (!user.twoFactor?.enabled || !code) return false;
  if (!/^\d{6}$/.test(code)) {
    if (totpOnly) return false;
    const hash = backupHash(code);
    if (!user.twoFactor.backupCodeHashes.includes(hash)) return false;
    user.twoFactor.backupCodeHashes = user.twoFactor.backupCodeHashes.filter(
      (value) => value !== hash,
    );
    return true;
  }
  return validTotp(
    decryptSecret(user.twoFactor.secretEnc, env.TWO_FACTOR_ENCRYPTION_KEY, user._id),
    code,
  );
}
export function requireEnabled(user) {
  if (!user.twoFactor?.enabled)
    throw new AppError(409, 'TWO_FACTOR_DISABLED', 'Two-factor authentication is not enabled');
}
