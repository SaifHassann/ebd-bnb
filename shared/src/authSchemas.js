import { z } from 'zod';
import { emailSchema } from './schemas.js';
import { COMMON_PASSWORDS } from './data/commonPasswords.js';
const commonPasswords = new Set(
  [...COMMON_PASSWORDS, 'password123'].map((value) => value.toLowerCase()),
);
export function passwordIssues(password, email = '') {
  const issues = [];
  if (password.length < 10) issues.push('Use at least 10 characters');
  if (new TextEncoder().encode(password).length > 72) issues.push('Use at most 72 UTF-8 bytes');
  const localPart = email.trim().split('@')[0].toLowerCase();
  if (localPart && password.toLowerCase().includes(localPart))
    issues.push('Do not include your email name');
  if (commonPasswords.has(password.toLowerCase())) issues.push('Choose a less common password');
  return issues;
}
export const passwordSchema = z.string().superRefine((password, ctx) => {
  for (const message of passwordIssues(password)) ctx.addIssue({ code: 'custom', message });
});
export const registerSchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1)
      .max(201)
      .refine((value) => {
        const [first, ...rest] = value.split(/\s+/u);
        return first.length <= 100 && rest.join(' ').length <= 100;
      }, 'Use at most 100 characters per given or family name'),
    email: emailSchema.max(254),
    password: passwordSchema,
  })
  .superRefine(({ email, password }, ctx) => {
    if (password.toLowerCase().includes(email.split('@')[0]))
      ctx.addIssue({
        code: 'custom',
        path: ['password'],
        message: 'Do not include your email name',
      });
  });
export const loginSchema = z.strictObject({
  email: emailSchema.max(254),
  password: z.string().min(1).max(200),
});
export const emailRequestSchema = z.strictObject({ email: emailSchema.max(254) });
export const tokenSchema = z.string().regex(/^[a-f0-9]{64}$/, 'This link is invalid');
export const tokenConfirmationSchema = z.strictObject({ token: tokenSchema });
export const resetConfirmationSchema = tokenConfirmationSchema.extend({ password: passwordSchema });
export const emptyBodySchema = z.preprocess((value) => value ?? {}, z.strictObject({}));
