import mongoose from 'mongoose';
import { User } from '../models/User.js';
import { deviceDto } from '../utils/deviceDto.js';
import { persistNotification, deliverNotification } from './notificationService.js';
import jwt from 'jsonwebtoken';
import { AuthToken } from '../models/AuthToken.js';
import { opaqueToken, hashToken } from '../utils/authCrypto.js';
import { now } from '../utils/clock.js';
import { selfUser } from '../utils/userDto.js';
import { AppError } from '../utils/AppError.js';
import { createSession } from './sessionService.js';
import { securityUser, touchSecurityUser, consumeFactor } from './securityHelpers.js';
async function signedInDevice(user, meta, context, transaction) {
  const device = deviceDto({ userAgent: meta.userAgent, ip: meta.ip });
  const fingerprint = /^[a-f0-9-]{36}$/i.test(meta.deviceId ?? '')
    ? 'browser:' + meta.deviceId
    : ['agent', device.browser, device.operatingSystem, device.device].join('/');
  const hash = hashToken(String(user._id) + '/' + fingerprint);
  const previous = await User.findOneAndUpdate(
    { _id: user._id, knownDevices: mongoose.trusted({ $ne: hash }) },
    { $push: { knownDevices: { $each: [hash], $slice: -64 } } },
    { session: transaction, returnDocument: 'before' },
  )
    .select('+knownDevices')
    .lean();
  const result = {
    user: selfUser(user),
    ...(await createSession(user._id, meta, context.env, transaction)),
  };
  if (user.emailVerifiedAt && previous?.knownDevices?.length) {
    result.deviceNotice = await persistNotification(
      {
        userId: user._id,
        type: 'security_alert',
        title: 'New sign-in from a new device',
        body:
          device.browser +
          ' on ' +
          device.operatingSystem +
          ' signed in at ' +
          now().toISOString() +
          '. Review your devices and sign out any you do not recognize.',
        link: '/account/login-security',
      },
      transaction,
    );
  }
  return result;
}
export async function deliverLogin(result, context) {
  if (result.deviceNotice) {
    await deliverNotification(result.deviceNotice, context);
    delete result.deviceNotice;
  }
  return result;
}
export async function completeLogin(user, meta, context, transaction) {
  if (!user.twoFactor?.enabled) return signedInDevice(user, meta, context, transaction);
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
    context.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: 300, issuer: 'ebd-bnb', audience: 'ebd-2fa-challenge' },
  );
  return { twoFactorRequired: true, challengeToken };
}
export async function finishChallenge(input, meta, context) {
  let claims;
  try {
    claims = jwt.verify(input.challengeToken, context.env.JWT_SECRET, {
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
    return signedInDevice(user, meta, context, transaction);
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
  return deliverLogin(result, context);
}
