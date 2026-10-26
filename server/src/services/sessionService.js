import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { Session } from '../models/Session.js';
import { User } from '../models/User.js';
import { selfUser, selfUserProjection } from '../utils/userDto.js';
import { opaqueToken, hashToken } from '../utils/authCrypto.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
import { persistNotification, deliverNotification } from './notificationService.js';
const trusted = mongoose.trusted;
export function assertActive(user) {
  if (!user || user.status === 'deleted')
    throw new AppError(401, 'SESSION_REVOKED', 'Please sign in again');
  if (user.status === 'suspended')
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account is suspended');
}
export function accessToken(session, env) {
  return jwt.sign(
    { sub: String(session.userId), sid: session.familyId, iat: Math.floor(now().getTime() / 1000) },
    env.JWT_ACCESS_SECRET,
    { algorithm: 'HS256', expiresIn: 900, issuer: 'ebd-bnb', audience: 'ebd-browser' },
  );
}
export async function createSession(userId, meta, env, transaction) {
  const refreshToken = opaqueToken();
  const [session] = await Session.create(
    [
      {
        userId,
        tokenHash: hashToken(refreshToken),
        familyId: randomUUID(),
        userAgent: meta.userAgent,
        ip: meta.ip,
        authenticatedAt: now(),
        startedAt: now(),
        lastUsedAt: now(),
        expiresAt: new Date(now().getTime() + 30 * 86400000),
      },
    ],
    { session: transaction },
  );
  return { accessToken: accessToken(session, env), refreshToken };
}
export async function authenticate(token, env) {
  let claims;
  try {
    claims = jwt.verify(token ?? '', env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: 'ebd-bnb',
      audience: 'ebd-browser',
      clockTimestamp: Math.floor(now().getTime() / 1000),
    });
  } catch (error) {
    throw new AppError(
      401,
      error.name === 'TokenExpiredError' ? 'TOKEN_EXPIRED' : 'UNAUTHENTICATED',
      'Please sign in',
    );
  }
  if (typeof claims.sid !== 'string' || !/^[a-f\d]{24}$/.test(claims.sub))
    throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
  // One indexed family lookup on every request makes revocation immediate, including old access JWTs after rotation.
  const session = await Session.findOneAndUpdate(
    {
      familyId: claims.sid,
      userId: claims.sub,
      revokedAt: null,
      expiresAt: trusted({ $gt: now() }),
    },
    { $set: { lastUsedAt: now() } },
    { returnDocument: 'after' },
  ).lean();
  if (!session) throw new AppError(401, 'SESSION_REVOKED', 'Please sign in again');
  const user = await User.findById(claims.sub).select(selfUserProjection).lean();
  assertActive(user);
  return {
    user: selfUser(user),
    familyId: session.familyId,
    authenticatedAt: session.authenticatedAt,
    accessExpiresAt: new Date(claims.exp * 1000),
  };
}
export async function refreshSession(token, context) {
  if (!/^[a-f\d]{64}$/.test(token ?? ''))
    throw new AppError(401, 'INVALID_REFRESH', 'Please sign in again');
  const tokenHash = hashToken(token);
  const outcome = await mongoose.connection.transaction(async (transaction) => {
    const current = await Session.findOne({ tokenHash }).session(transaction);
    if (!current || current.expiresAt <= now()) return { invalid: true };
    if (current.replacedByHash) {
      await Session.updateMany(
        { familyId: current.familyId, revokedAt: null },
        { $set: { revokedAt: now() } },
        { session: transaction },
      );
      const notification = await persistNotification(
        {
          userId: current.userId,
          type: 'security_alert',
          title: 'Security alert: session revoked',
          body: 'A previously used refresh token was presented. We signed this device out to protect your account. Please sign in again.',
          link: '/account/login-security',
        },
        transaction,
      );
      return { reuse: true, notification, familyId: current.familyId };
    }
    if (current.revokedAt) return { invalid: true };
    const user = await User.findById(current.userId)
      .select(selfUserProjection)
      .session(transaction)
      .lean();
    assertActive(user);
    const refreshToken = opaqueToken();
    current.revokedAt = now();
    current.replacedByHash = hashToken(refreshToken);
    await current.save({ session: transaction });
    const [next] = await Session.create(
      [
        {
          userId: current.userId,
          tokenHash: current.replacedByHash,
          familyId: current.familyId,
          userAgent: current.userAgent,
          ip: current.ip,
          lastUsedAt: now(),
          authenticatedAt: current.authenticatedAt,
          startedAt: current.startedAt || current.createdAt,
          expiresAt: new Date(now().getTime() + 30 * 86400000),
        },
      ],
      { session: transaction },
    );
    return { accessToken: accessToken(next, context.env), refreshToken, user: selfUser(user) };
  });
  if (outcome.reuse) {
    context.io?.in(`session:${outcome.familyId}`).disconnectSockets(true);
    await deliverNotification(outcome.notification, context);
    throw new AppError(401, 'REFRESH_REUSE', 'Please sign in again');
  }
  if (outcome.invalid) throw new AppError(401, 'INVALID_REFRESH', 'Please sign in again');
  return outcome;
}
export async function logoutSession(familyId, context = {}) {
  await Session.updateMany({ familyId, revokedAt: null }, { $set: { revokedAt: now() } });
  context.io?.in(`session:${familyId}`).disconnectSockets(true);
}
export async function revokeUserSessions(userId, transaction) {
  await Session.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: now() } },
    { session: transaction },
  );
}
