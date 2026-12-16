import nodemailer from 'nodemailer';
import { createBrevoProvider, EmailProviderError } from './brevo.js';
import { createResendProvider } from './resend.js';
export function createEmailProvider(env, { storeEmail, transport, fetchImpl } = {}) {
  if (env.RESEND_API_KEY) return createResendProvider(env, fetchImpl);
  if (env.BREVO_API_KEY) return createBrevoProvider(env, fetchImpl);
  if (!env.SMTP_HOST) {
    if (env.NODE_ENV === 'production')
      throw new Error('Resend, Brevo or SMTP is required in production');
    return { send: storeEmail };
  }
  const smtp =
    transport ??
    nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      requireTLS: env.SMTP_PORT !== 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });
  return {
    async verify() {
      try {
        await smtp.verify();
      } catch {
        throw new EmailProviderError();
      }
    },
    send: (email) =>
      smtp.sendMail({
        ...email,
        from: env.EMAIL_FROM,
        disableFileAccess: true,
        disableUrlAccess: true,
      }),
  };
}
