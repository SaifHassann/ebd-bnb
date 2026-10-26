import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { AuthToken } from '../models/AuthToken.js';
import { opaqueToken, hashToken } from '../utils/authCrypto.js';
import { now } from '../utils/clock.js';
import { selfUser } from '../utils/userDto.js';
import { AppError } from '../utils/AppError.js';
import { createSession } from './sessionService.js';
import { securityUser, touchSecurityUser, consumeFactor } from './securityHelpers.js';
export async function completeLogin(user, meta, context, transaction) {
  if (!user.twoFactor?.enabled)
    return {
      user: selfUser(user),
      ...(await createSession(user._id, meta, context.env, transaction)),
    };
  const nonce = opaqueToken();
  await AuthToken.create(
    [
      {
        userId: user._id,
        type: 'login_2fa',
        tokenHash: hashToken(nonce),
        expiresAt: new Date(now().getTime() + 300000),
        attempts: 0,
      },
    ],
    { session: transaction },
  );
  const challengeToken = jwt.sign(
    { sub: String(user._id), jti: nonce, iat: Math.floor(now().getTime() / 1000) },
    context.env.JWT_ACCESS_SECRET,
    { algorithm: 'HS256', expiresIn: 300, issuer: 'ebd-bnb', audience: 'ebd-2fa-challenge' },
  );
  return { twoFactorRequired: true, challengeToken };
}
export async function finishChallenge(input, meta, context) {
  let claims;
  try {
    claims = jwt.verify(input.challengeToken, context.env.JWT_ACCESS_SECRET, {
      algorithms: ['HS256'],
      issuer: 'ebd-bnb',
      audience: 'ebd-2fa-challenge',
      clockTimestamp: Math.floor(now().getTime() / 1000),
    });
    if (!/^[a-f\d]{24}$/.test(claims.sub) || !/^[a-f\d]{64}$/.test(claims.jti)) throw new Error();
  } catch {
    throw new AppError(
      401,
      'INVALID_CHALLENGE',
      'This sign-in challenge has expired. Start again.',
    );
  }
  const result = await mongoose.connection.transaction(async (transaction) => {
    const record = await AuthToken.findOne({
      tokenHash: hashToken(claims.jti),
      type: 'login_2fa',
      userId: claims.sub,
      usedAt: null,
      expiresAt: mongoose.trusted({ $gt: now() }),
    }).session(transaction);
    if (!record || record.attempts >= 5) return { invalid: true };
    const user = await securityUser(claims.sub, transaction);
    record.attempts += 1;
    const valid = await consumeFactor(user, input.code, context.env);
    if (valid || record.attempts >= 5) record.usedAt = now();
    await record.save({ session: transaction });
    if (!valid) return { wrong: true, exhausted: record.attempts >= 5 };
    await touchSecurityUser(user, transaction);
    return {
      user: selfUser(user),
      ...(await createSession(user._id, meta, context.env, transaction)),
    };
  });
  if (result.invalid)
    throw new AppError(
      401,
      'INVALID_CHALLENGE',
      'This sign-in challenge was used or has expired. Start again.',
    );
  if (result.wrong)
    throw new AppError(
      result.exhausted ? 429 : 401,
      result.exhausted ? 'CHALLENGE_LOCKED' : 'INVALID_TWO_FACTOR_CODE',
      result.exhausted
        ? 'Too many attempts. Start sign-in again.'
        : 'That authenticator or backup code is not valid',
    );
  return result;
}
