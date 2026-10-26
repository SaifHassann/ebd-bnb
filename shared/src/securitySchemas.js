import { z } from 'zod';
import { passwordSchema } from './authSchemas.js';
export const googleCredentialSchema = z.strictObject({ credential: z.string().min(1).max(8192) });
export const factorCodeSchema = z
  .string()
  .trim()
  .regex(
    /^(?:\d{6}|[a-f\d]{16}|[a-f\d]{4}(?:-[a-f\d]{4}){3})$/i,
    'Enter a six-digit authenticator code or a backup code',
  );
export const totpCodeSchema = z.strictObject({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter a six-digit code'),
});
export const challengeSchema = z.strictObject({
  challengeToken: z.string().min(1).max(2048),
  code: factorCodeSchema,
});
export const reauthenticationSchema = z
  .strictObject({
    password: z.string().min(1).max(200).optional(),
    credential: z.string().min(1).max(8192).optional(),
    code: factorCodeSchema.optional(),
  })
  .refine(
    (v) => Boolean(v.password) !== Boolean(v.credential),
    'Use your password or Google to confirm your identity',
  );
export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(200),
  password: passwordSchema,
});
export const disableTwoFactorSchema = z
  .strictObject({
    password: z.string().min(1).max(200).optional(),
    code: factorCodeSchema.optional(),
  })
  .refine(
    (v) => Boolean(v.password) !== Boolean(v.code),
    'Enter your password, or an authenticator code for a Google-only account',
  );
