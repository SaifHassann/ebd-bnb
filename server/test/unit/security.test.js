import { it, expect, vi, afterEach } from 'vitest';
import { OAuth2Client } from 'google-auth-library';
import { generate } from 'otplib';
import { createGoogleVerifier } from '../../src/providers/google/index.js';
import {
  encryptSecret,
  decryptSecret,
  createBackupCodes,
  backupHash,
  validTotp,
} from '../../src/utils/twoFactorCrypto.js';
import { approximateIp, deviceDto } from '../../src/utils/deviceDto.js';
import { setClock, resetClock, now } from '../../src/utils/clock.js';
import { secureDemoAccount } from '../../seed/fixtures.js';
import { demoBanner } from '../../src/services/seedService.js';
afterEach(() => {
  vi.restoreAllMocks();
  resetClock();
});
it('uses a fresh IV and binds encrypted TOTP data to the owner, key and authentication tag', () => {
  const key = Buffer.alloc(32, 1).toString('base64');
  const a = encryptSecret(secureDemoAccount.secret, key, 'owner');
  const b = encryptSecret(secureDemoAccount.secret, key, 'owner');
  expect(a).not.toBe(b);
  expect(a).not.toContain(secureDemoAccount.secret);
  expect(decryptSecret(a, key, 'owner')).toBe(secureDemoAccount.secret);
  for (const [cipher, candidate, owner] of [
    [a, key, 'other'],
    [a, Buffer.alloc(32, 2).toString('base64'), 'owner'],
    [a + '.extra', key, 'owner'],
    ['v2.bad', key, 'owner'],
  ]) {
    expect(() => decryptSecret(cipher, candidate, owner)).toThrow(/Use a backup code/);
  }
  const fields = a.split('.');
  fields[3] = Buffer.alloc(16).toString('base64');
  expect(() => decryptSecret(fields.join('.'), key, 'owner')).toThrow();
});
it('produces ten independently hashed backup codes and accepts formatted/lowercase input', () => {
  const { codes, hashes } = createBackupCodes();
  expect(new Set(codes).size).toBe(10);
  expect(new Set(hashes).size).toBe(10);
  codes.forEach((code, i) => {
    expect(code).toMatch(/^(?:[A-F\d]{4}-){3}[A-F\d]{4}$/);
    expect(backupHash(code.replaceAll('-', '').toLowerCase())).toBe(hashes[i]);
    expect(hashes[i]).not.toContain(code);
  });
});
it('uses the overridable clock, a one-step TOTP tolerance and strict six-digit input', async () => {
  const instant = new Date('2028-06-01T12:00:00Z');
  setClock(() => instant);
  const token = await generate({ secret: secureDemoAccount.secret, epoch: now().getTime() / 1000 });
  expect(await validTotp(secureDemoAccount.secret, token)).toBe(true);
  expect(await validTotp(secureDemoAccount.secret, 'invalid')).toBe(false);
  setClock(() => new Date(instant.getTime() + 90000));
  expect(await validTotp(secureDemoAccount.secret, token)).toBe(false);
});
it('calls the Google library with the configured audience and never reaches Google in the test', async () => {
  const payload = { sub: 'test', email_verified: true };
  const verify = vi
    .spyOn(OAuth2Client.prototype, 'verifyIdToken')
    .mockResolvedValue({ getPayload: () => payload });
  expect(
    await createGoogleVerifier({ GOOGLE_CLIENT_ID: '123-test.apps.googleusercontent.com' })(
      'test-credential',
    ),
  ).toBe(payload);
  expect(verify).toHaveBeenCalledWith({
    idToken: 'test-credential',
    audience: '123-test.apps.googleusercontent.com',
  });
});
it('masks network addresses and exposes parsed device labels without raw network/token fields', () => {
  expect(approximateIp('::ffff:192.168.10.22')).toBe('192.168.10.x');
  expect(approximateIp('2001:db8:1234:abcd:1:2:3:4')).toBe('2001:db8:1234:…');
  expect(approximateIp('unknown')).toBe('Unavailable');
  expect(
    deviceDto(
      {
        familyId: 'a',
        ip: '192.168.1.2',
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1',
      },
      'a',
    ),
  ).toMatchObject({
    current: true,
    device: 'iPhone',
    operatingSystem: 'iOS',
    approximateIp: '192.168.1.x',
  });
  expect(deviceDto({}).current).toBe(false);
});
it('includes the intentionally public secure demo only in the explicit development banner', () => {
  expect(demoBanner()).not.toContain(secureDemoAccount.secret);
  expect(demoBanner({ secure: true })).toContain(secureDemoAccount.secret);
  expect(demoBanner({ secure: true })).toContain(secureDemoAccount.email);
});
