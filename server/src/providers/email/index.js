import nodemailer from 'nodemailer';
export function createEmailProvider(env, { storeEmail, transport } = {}) {
  if (!env.SMTP_HOST) {
    if (env.NODE_ENV === 'production') throw new Error('SMTP is required in production');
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
    send: (email) =>
      smtp.sendMail({
        ...email,
        from: env.EMAIL_FROM,
        disableFileAccess: true,
        disableUrlAccess: true,
      }),
  };
}
