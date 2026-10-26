import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { generateSecret, generateURI, verify } from 'otplib';
import { now } from './clock.js';
import { AppError } from './AppError.js';
import { hashToken } from './authCrypto.js';
export { generateSecret, generateURI };
export function encryptSecret(secret, key, userId) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', Buffer.from(key, 'base64'), iv);
  cipher.setAAD(Buffer.from(`ebd-bnb:totp:${userId}`));
  const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
  return [
    'v1',
    iv.toString('base64'),
    encrypted.toString('base64'),
    cipher.getAuthTag().toString('base64'),
  ].join('.');
}
export function decryptSecret(value, key, userId) {
  try {
    const [version, iv, data, tag, extra] = value.split('.');
    if (version !== 'v1' || extra) throw new Error('Invalid ciphertext');
    const decipher = createDecipheriv(
      'aes-256-gcm',
      Buffer.from(key, 'base64'),
      Buffer.from(iv, 'base64'),
    );
    decipher.setAAD(Buffer.from(`ebd-bnb:totp:${userId}`));
    decipher.setAuthTag(Buffer.from(tag, 'base64'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString(
      'utf8',
    );
  } catch {
    throw new AppError(
      409,
      'TWO_FACTOR_KEY_UNAVAILABLE',
      'Your authenticator cannot be read. Use a backup code or contact support for recovery.',
    );
  }
}
export const backupHash = (code) => hashToken(code.replaceAll('-', '').toUpperCase());
export function createBackupCodes() {
  const codes = Array.from({ length: 10 }, () =>
    randomBytes(8).toString('hex').toUpperCase().match(/.{4}/g).join('-'),
  );
  return { codes, hashes: codes.map(backupHash) };
}
export async function validTotp(secret, code) {
  if (!/^\d{6}$/.test(code ?? '')) return false;
  return (
    await verify({
      secret,
      token: code,
      epoch: Math.floor(now().getTime() / 1000),
      epochTolerance: 30,
    })
  ).valid;
}
