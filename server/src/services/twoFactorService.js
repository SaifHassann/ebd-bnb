import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
import {
  generateSecret,
  generateURI,
  encryptSecret,
  decryptSecret,
  validTotp,
  createBackupCodes,
} from '../utils/twoFactorCrypto.js';
import {
  securityUser,
  touchSecurityUser,
  requireEnabled,
  consumeFactor,
  revokeOtherSessions,
  disconnectFamilies,
  invalidateAuthTokens,
  securityNotice,
} from './securityHelpers.js';
import { deliverNotification } from './notificationService.js';
function verified(user) {
  if (!user.emailVerifiedAt)
    throw new AppError(
      403,
      'EMAIL_NOT_VERIFIED',
      'Verify your email before setting up two-factor authentication',
    );
}
export async function setupTwoFactor(auth, context) {
  const secret = generateSecret();
  const user = await mongoose.connection.transaction(async (transaction) => {
    const user = await securityUser(auth.user._id, transaction);
    verified(user);
    if (user.twoFactor?.enabled)
      throw new AppError(409, 'TWO_FACTOR_ENABLED', 'Two-factor authentication is already enabled');
    user.twoFactor = {
      enabled: false,
      pendingSecretEnc: encryptSecret(secret, context.env.TWO_FACTOR_ENCRYPTION_KEY, user._id),
      pendingExpiresAt: new Date(now().getTime() + 600000),
      backupCodeHashes: [],
    };
    await touchSecurityUser(user, transaction);
    return user;
  });
  const otpauthUri = generateURI({ issuer: "ebd bn'b", label: user.email, secret });
  return {
    secret,
    otpauthUri,
    qrCode: await QRCode.toDataURL(otpauthUri, { width: 256, margin: 2 }),
    expiresAt: user.twoFactor.pendingExpiresAt,
  };
}
export async function enableTwoFactor(input, auth, context) {
  const { codes, hashes } = createBackupCodes();
  const result = await mongoose.connection.transaction(async (transaction) => {
    const user = await securityUser(auth.user._id, transaction);
    verified(user);
    if (user.twoFactor?.enabled)
      throw new AppError(409, 'TWO_FACTOR_ENABLED', 'Two-factor authentication is already enabled');
    if (!user.twoFactor?.pendingSecretEnc || user.twoFactor.pendingExpiresAt <= now())
      throw new AppError(409, 'TWO_FACTOR_SETUP_EXPIRED', 'Start authenticator setup again');
    const secret = decryptSecret(
      user.twoFactor.pendingSecretEnc,
      context.env.TWO_FACTOR_ENCRYPTION_KEY,
      user._id,
    );
    if (!(await validTotp(secret, input.code)))
      throw new AppError(401, 'INVALID_TWO_FACTOR_CODE', 'That authenticator code is not valid');
    user.twoFactor = {
      enabled: true,
      secretEnc: user.twoFactor.pendingSecretEnc,
      backupCodeHashes: hashes,
    };
    await touchSecurityUser(user, transaction);
    await invalidateAuthTokens(user._id, transaction);
    return {
      families: await revokeOtherSessions(user._id, auth.familyId, transaction),
      notification: await securityNotice(
        user._id,
        'Two-factor authentication enabled',
        'An authenticator is now required at sign-in. Other devices were signed out. Keep your backup codes somewhere private.',
        transaction,
      ),
    };
  });
  disconnectFamilies(result.families, context);
  await deliverNotification(result.notification, context);
  return { backupCodes: codes };
}
export async function disableTwoFactor(input, auth, context) {
  const result = await mongoose.connection.transaction(async (transaction) => {
    const user = await securityUser(auth.user._id, transaction);
    requireEnabled(user);
    const valid = user.passwordHash
      ? Boolean(input.password) && (await bcrypt.compare(input.password, user.passwordHash))
      : await consumeFactor(user, input.code, context.env, { totpOnly: true });
    if (!valid)
      throw new AppError(
        401,
        'INVALID_CREDENTIALS',
        user.passwordHash
          ? 'Your current password is incorrect'
          : 'Enter a valid authenticator code',
      );
    user.twoFactor = undefined;
    await touchSecurityUser(user, transaction);
    await invalidateAuthTokens(user._id, transaction);
    return {
      families: await revokeOtherSessions(user._id, auth.familyId, transaction),
      notification: await securityNotice(
        user._id,
        'Two-factor authentication disabled',
        'Your authenticator and backup codes were removed. Other devices were signed out. Review your account if this was not you.',
        transaction,
      ),
    };
  });
  disconnectFamilies(result.families, context);
  await deliverNotification(result.notification, context);
}
export async function regenerateBackupCodes(auth, context) {
  const { codes, hashes } = createBackupCodes();
  const notification = await mongoose.connection.transaction(async (transaction) => {
    const user = await securityUser(auth.user._id, transaction);
    requireEnabled(user);
    user.twoFactor.backupCodeHashes = hashes;
    await touchSecurityUser(user, transaction);
    return securityNotice(
      user._id,
      'Backup codes replaced',
      'A new set of backup codes was created. Previous backup codes no longer work.',
      transaction,
    );
  });
  await deliverNotification(notification, context);
  return { backupCodes: codes };
}
