import { DevEmail } from '../models/DevEmail.js';
import { emailTemplate } from '../providers/email/template.js';
export async function storeDevEmail(email) {
  await DevEmail.create(email);
}
export async function listDevEmails({ page, limit }) {
  const [data, total] = await Promise.all([
    DevEmail.find()
      .select('to subject html text createdAt')
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    DevEmail.countDocuments(),
  ]);
  return { data, page, limit, total };
}
export async function sendEmail(context, to, content) {
  try {
    await context.email.send({ to, ...emailTemplate(content) });
  } catch {
    context.logger?.error({ code: 'EMAIL_DELIVERY_FAILED' }, 'Email delivery failed');
  }
}
