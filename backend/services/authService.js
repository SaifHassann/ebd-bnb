import mongoose from 'mongoose';
import { completeLogin, deliverLogin } from './authChallengeService.js';
import bcrypt from 'bcryptjs';
import { passwordIssues } from '@ebd/shared';
import { User } from '../models/User.js';
import { AuthToken } from '../models/AuthToken.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
import { opaqueToken, hashToken } from '../utils/authCrypto.js';
import { revokeUserSessions, assertActive } from './sessionService.js';
import { sendEmail } from './emailService.js';
import { persistNotification, deliverNotification } from './notificationService.js';
const trusted = mongoose.trusted;
const hour = 3600000;
const dummyHash = bcrypt.hash('Unrelated timing comparison phrase', 12);
export const registrationMessage = { message: 'Check your inbox to finish signing up' };
export const resetMessage = {
  message: 'If an account exists, check your inbox for a password reset link',
};
function limited(code, message, until) {
  const error = new AppError(429, code, message);
  error.retryAfter = Math.max(1, Math.ceil((until - now()) / 1000));
  return error;
}
async function issueToken(userId, type, transaction) {
  const token = opaqueToken();
  await AuthToken.updateMany(
    { userId, type, usedAt: null },
    { $set: { usedAt: now() } },
    { session: transaction },
  );
  await AuthToken.create(
    [
      {
        userId,
        type,
        tokenHash: hashToken(token),
        expiresAt: new Date(now().getTime() + (type === 'verify_email' ? 24 * hour : hour / 2)),
      },
    ],
    { session: transaction },
  );
  return token;
}
function verificationContent(token, env) {
  return {
    type: 'verify_email',
    subject: 'Verify your email',
    message: 'Confirm your email address to finish signing up. This link expires in 24 hours.',
    link: `${env.APP_URL}/verify-email?token=${token}`,
    action: 'Verify email',
  };
}
export async function register(input, meta, context) {
  // Hash in both branches so duplicate signup does not bypass the expensive password work.
  const passwordHash = await bcrypt.hash(input.password, 12);
  let outcome;
  try {
    outcome = await mongoose.connection.transaction(async (transaction) => {
      const existing = await User.findOne({ email: input.email }).session(transaction).lean();
      if (existing) return { existing: true };
      const [firstName, ...familyName] = input.name.split(/\s+/u);
      const [user] = await User.create(
        [
          {
            firstName,
            lastName: familyName.join(' '),
            email: input.email,
            password: passwordHash,
            verificationLastSentAt: now(),
          },
        ],
        { session: transaction },
      );
      const verificationToken = await issueToken(user._id, 'verify_email', transaction);
      const session = await completeLogin(user, meta, context, transaction);
      return { verificationToken, user: session.user, token: session.accessToken };
    });
  } catch (error) {
    if (error.code !== 11000) throw error;
    outcome = { existing: true };
  }
  await sendEmail(
    context,
    input.email,
    outcome.existing
      ? {
          type: 'duplicate_signup',
          subject: 'Someone tried to sign up with your email',
          message:
            'An account already exists for this email. If this was you, sign in or request a password reset. Your account has not changed.',
        }
      : verificationContent(outcome.verificationToken, context.env),
  );
  return outcome.existing ? registrationMessage : { token: outcome.token, user: outcome.user };
}
export async function login(input, meta, context) {
  const outcome = await mongoose.connection.transaction(async (transaction) => {
    const user = await User.findOne({ email: input.email })
      .select('+password +failedLogins +lockUntil +twoFactor')
      .session(transaction);
    if (!user) {
      await bcrypt.compare(input.password, await dummyHash);
      return { invalid: true };
    }
    assertActive(user);
    if (user.lockUntil > now()) return { locked: user.lockUntil };
    if (user.lockUntil && user.lockUntil <= now()) {
      user.failedLogins = 0;
      user.lockUntil = undefined;
    }
    if (
      !(await bcrypt.compare(input.password, user.password || (await dummyHash))) ||
      !user.password
    ) {
      user.failedLogins += 1;
      if (user.failedLogins >= 5) user.lockUntil = new Date(now().getTime() + 15 * 60000);
      await user.save({ session: transaction });
      return user.lockUntil ? { locked: user.lockUntil } : { invalid: true };
    }
    user.failedLogins = 0;
    user.lockUntil = undefined;
    await user.save({ session: transaction });
    return completeLogin(user, meta, context, transaction);
  });
  if (outcome.locked)
    throw limited(
      'ACCOUNT_LOCKED',
      'Too many attempts. Try again after the countdown.',
      outcome.locked,
    );
  if (outcome.invalid)
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect');
  return deliverLogin(outcome, context);
}
export async function resendVerification(userId, context) {
  const result = await mongoose.connection.transaction(async (transaction) => {
    const user = await User.findById(userId)
      .select('+verificationLastSentAt +verificationWindowAt +verificationSendCount')
      .session(transaction);
    assertActive(user);
    if (user.emailVerifiedAt)
      throw new AppError(409, 'EMAIL_ALREADY_VERIFIED', 'Your email is already verified');
    if (user.verificationLastSentAt && now() - user.verificationLastSentAt < 60000)
      throw limited(
        'VERIFICATION_COOLDOWN',
        'Please wait before requesting another email',
        new Date(user.verificationLastSentAt.getTime() + 60000),
      );
    if (!user.verificationWindowAt || now() - user.verificationWindowAt >= hour) {
      user.verificationWindowAt = now();
      user.verificationSendCount = 0;
    }
    if (user.verificationSendCount >= 3)
      throw limited(
        'VERIFICATION_RATE_LIMIT',
        'Verification email limit reached',
        new Date(user.verificationWindowAt.getTime() + hour),
      );
    user.verificationSendCount += 1;
    user.verificationLastSentAt = now();
    await user.save({ session: transaction });
    return { email: user.email, token: await issueToken(userId, 'verify_email', transaction) };
  });
  await sendEmail(context, result.email, verificationContent(result.token, context.env));
  return { message: 'Check your inbox for a verification link', retryAfter: 60 };
}
async function consumeToken(token, type, transaction) {
  const record = await AuthToken.findOneAndUpdate(
    { tokenHash: hashToken(token), type, usedAt: null, expiresAt: trusted({ $gt: now() }) },
    { $set: { usedAt: now() } },
    { returnDocument: 'after', session: transaction },
  );
  if (!record) throw new AppError(400, 'INVALID_TOKEN', 'This link is invalid or has expired');
  return record;
}
export async function verifyEmail(token, meta, context) {
  const result = await mongoose.connection.transaction(async (transaction) => {
    const record = await consumeToken(token, 'verify_email', transaction);
    const user = await User.findById(record.userId).select('+twoFactor').session(transaction);
    assertActive(user);
    user.emailVerifiedAt = now();
    await user.save({ session: transaction });
    return completeLogin(user, meta, context, transaction);
  });
  return deliverLogin(result, context);
}
export async function createPasswordResetToken(user, transaction) {
  // Serialize issuance with account changes and other requests, including Google-only accounts.
  user.updatedAt = now();
  user.markModified('updatedAt');
  await user.save({ session: transaction });
  return issueToken(user._id, 'reset_password', transaction);
}
export async function deliverPasswordReset(email, token, context) {
  await sendEmail(context, email, {
    type: 'password_reset',
    subject: 'Reset your password',
    message: 'Choose a new password using this single-use link. It expires in 30 minutes.',
    link: `${context.env.APP_URL}/reset-password?token=${token}`,
    action: 'Reset password',
  });
}
export async function requestPasswordReset(email, context) {
  const result = await mongoose.connection.transaction(async (transaction) => {
    const user = await User.findOne({ email, status: 'active' }).session(transaction);
    if (!user) return null;
    return createPasswordResetToken(user, transaction);
  });
  if (result) await deliverPasswordReset(email, result, context);
  return resetMessage;
}
export async function resetPassword({ token, password }, context) {
  const passwordHash = await bcrypt.hash(password, 12);
  const result = await mongoose.connection.transaction(async (transaction) => {
    const record = await consumeToken(token, 'reset_password', transaction);
    const user = await User.findById(record.userId)
      .select('+failedLogins +lockUntil')
      .session(transaction);
    assertActive(user);
    const issues = passwordIssues(password, user.email);
    if (issues.length)
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Please check your input',
        issues.map((message) => ({ path: 'password', message })),
      );
    user.password = passwordHash;
    user.failedLogins = 0;
    user.lockUntil = undefined;
    await user.save({ session: transaction });
    await revokeUserSessions(user._id, transaction);
    await AuthToken.updateMany(
      { userId: user._id, usedAt: null },
      { $set: { usedAt: now() } },
      { session: transaction },
    );
    const notification = await persistNotification(
      {
        userId: user._id,
        type: 'security_alert',
        title: 'Your password was reset',
        body: 'Your password was changed and all devices were signed out. If this was not you, request another password reset immediately.',
        link: '/account/login-security',
      },
      transaction,
    );
    return { userId: user._id, notification };
  });
  await deliverNotification(result.notification, context);
  context.io?.in(`user:${result.userId}`).disconnectSockets(true);
  return { message: 'Password reset. Sign in with your new password.' };
}
