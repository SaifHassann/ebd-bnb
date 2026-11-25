import mongoose from 'mongoose';
import { z } from 'zod';
import { User } from '../models/User.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
import { selfUser } from '../utils/userDto.js';
import { assertActive, revokeUserSessions, createSession } from './sessionService.js';
import { completeLogin, deliverLogin } from './authChallengeService.js';
import {
  securityUser,
  touchSecurityUser,
  invalidateAuthTokens,
  securityNotice,
} from './securityHelpers.js';
import { deliverNotification } from './notificationService.js';
export async function verifiedGoogle(credential, context) {
  if (!context.env.GOOGLE_CLIENT_ID)
    throw new AppError(409, 'GOOGLE_DISABLED', 'Google sign-in is not configured');
  try {
    const claims = await context.googleVerifier(credential);
    if (
      claims?.aud !== context.env.GOOGLE_CLIENT_ID ||
      claims.email_verified !== true ||
      !z.email().safeParse(claims.email).success ||
      typeof claims.sub !== 'string' ||
      !claims.sub ||
      claims.sub.length > 255
    )
      throw new Error();
    return { ...claims, email: claims.email.trim().toLowerCase() };
  } catch {
    throw new AppError(
      401,
      'INVALID_GOOGLE_TOKEN',
      'Google could not verify this sign-in. Please try again.',
    );
  }
}
async function resolveGoogleUser(claims, transaction) {
  let user = await User.findOne({ googleId: claims.sub })
    .select('+googleId +password +twoFactor')
    .session(transaction);
  if (!user)
    user = await User.findOne({ email: claims.email })
      .select('+googleId +password +twoFactor')
      .session(transaction);
  if (!user) {
    [user] = await User.create(
      [
        {
          email: claims.email,
          googleId: claims.sub,
          emailVerifiedAt: now(),
          firstName: String(claims.given_name || claims.name || 'Guest').slice(0, 100),
          lastName: String(claims.family_name || 'Member').slice(0, 100),
        },
      ],
      { session: transaction },
    );
    return { user, takeover: false };
  }
  assertActive(user);
  if (user.googleId && user.googleId !== claims.sub)
    throw new AppError(
      409,
      'GOOGLE_ALREADY_LINKED',
      'This account is linked to another Google identity',
    );
  const takeover = !user.emailVerifiedAt;
  if (takeover) {
    // OQ-42: an unverified password owner must retain no route back into the verified identity.
    user.password = undefined;
    user.twoFactor = undefined;
    user.failedLogins = 0;
    user.lockUntil = undefined;
    await revokeUserSessions(user._id, transaction);
    await invalidateAuthTokens(user._id, transaction);
  }
  user.emailVerifiedAt ??= now();
  user.googleId = claims.sub;
  await touchSecurityUser(user, transaction);
  return { user, takeover };
}
export async function googleLogin(input, meta, context) {
  const claims = await verifiedGoogle(input.credential, context);
  let result;
  try {
    result = await mongoose.connection.transaction(async (transaction) => {
      const { user, takeover } = await resolveGoogleUser(claims, transaction);
      return {
        login: await completeLogin(user, meta, context, transaction),
        takeover,
        userId: user._id,
      };
    });
  } catch (error) {
    if (error.code === 11000)
      throw new AppError(
        409,
        'GOOGLE_LINK_CONFLICT',
        'The account changed. Please try signing in again.',
      );
    throw error;
  }
  if (result.takeover) context.io?.in(`user:${result.userId}`).disconnectSockets(true);
  return deliverLogin(result.login, context);
}
export async function linkGoogle(input, auth, meta, context) {
  const claims = await verifiedGoogle(input.credential, context);
  const result = await mongoose.connection.transaction(async (transaction) => {
    const current = await securityUser(auth.user._id, transaction);
    if (claims.email !== current.email)
      throw new AppError(
        403,
        'GOOGLE_EMAIL_MISMATCH',
        'Choose the Google account with the same email address',
      );
    const linked = await User.findOne({ googleId: claims.sub }).session(transaction);
    if (linked && String(linked._id) !== String(current._id))
      throw new AppError(
        409,
        'GOOGLE_ALREADY_LINKED',
        'This Google identity belongs to another account',
      );
    const { user, takeover } = await resolveGoogleUser(claims, transaction);
    const notification = await securityNotice(
      user._id,
      'Google linked to your account',
      'Google sign-in was linked to your account. Review your security settings if this was not you.',
      transaction,
    );
    return {
      user: selfUser(user),
      takeover,
      notification,
      ...(takeover ? await createSession(user._id, meta, context.env, transaction) : {}),
    };
  });
  if (result.takeover) context.io?.in(`user:${auth.user._id}`).disconnectSockets(true);
  await deliverNotification(result.notification, context);
  return result;
}
export async function unlinkGoogle(auth, context) {
  const notification = await mongoose.connection.transaction(async (transaction) => {
    const user = await securityUser(auth.user._id, transaction);
    if (!user.password)
      throw new AppError(
        409,
        'PASSWORD_REQUIRED',
        'Set a password through the password-reset email before unlinking Google',
      );
    user.googleId = undefined;
    await touchSecurityUser(user, transaction);
    return securityNotice(
      user._id,
      'Google unlinked from your account',
      'Google sign-in was removed. You can still sign in with your password.',
      transaction,
    );
  });
  await deliverNotification(notification, context);
}
