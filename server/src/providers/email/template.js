export const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
// One layout and a complete catalog keep SMTP and the development mailbox equivalent.
export const emailTypes = {
  verify_email: [
    'Welcome aboard',
    'Verify your email',
    'Confirm your email to start planning your next stay.',
    'Verify email',
  ],
  duplicate_signup: [
    'Account security',
    'You already have an account',
    'Someone tried to sign up with this email. You can sign in to your existing account.',
    'Sign in',
  ],
  password_reset: [
    'Account security',
    'Reset your password',
    'Choose a new password using this single-use link. It expires in 30 minutes.',
    'Reset password',
  ],
  password_reset_confirmation: [
    'Account security',
    'Your password was reset',
    'Your password was changed and all devices were signed out. If this was not you, reset your password immediately.',
    'Review account',
  ],
  booking_requested: [
    'Reservation request',
    'A new stay is waiting',
    'A guest requested a stay at your listing. Review the dates and guest profile before deciding.',
    'Review request',
  ],
  booking_confirmed: [
    'Your next stay',
    'Reservation confirmed',
    'Your stay is confirmed. Find your arrival details and receipt in your trip.',
    'View reservation',
  ],
  booking_declined: [
    'Reservation update',
    'Request declined',
    'The host could not accept this request. You can explore other stays for your dates.',
    'View reservation',
  ],
  booking_expired: [
    'Reservation update',
    'Request expired',
    'The request window has ended. No payment was collected.',
    'View reservation',
  ],
  booking_cancelled: [
    'Reservation update',
    'Reservation cancelled',
    'Your reservation was cancelled. The reservation page includes the refund calculation and status.',
    'View cancellation',
  ],
  payment_failed: [
    'Payment update',
    'Payment could not be completed',
    'Your payment was declined. Return to the reservation to review your options.',
    'View reservation',
  ],
  new_message: [
    'Inbox',
    'A new message from your host',
    'There is a new message in your conversation. Open your inbox to read it and reply.',
    'Read message',
  ],
  review_received: [
    'Reviews',
    'A review is waiting',
    'Your host has written a review. Share your own experience before the review window closes.',
    'Write a review',
  ],
  review_published: [
    'Reviews',
    'Your stay reviews are published',
    'The reviews for your recent stay are now available on the reservation.',
    'Read reviews',
  ],
  review_reminder: [
    'Reviews',
    'Share your stay',
    'There is still time to review your recent stay. Your experience helps future guests and hosts.',
    'Write a review',
  ],
  listing_suspended: [
    'Listing update',
    'Your listing was suspended',
    'Your listing is temporarily hidden. Review the moderation reason in your hosting workspace.',
    'View listing',
  ],
  listing_restored: [
    'Listing update',
    'Your listing suspension was lifted',
    'Your listing has returned to its previous status. Review it in your hosting workspace.',
    'View listing',
  ],
  listing_approved: [
    'Listing update',
    'Your listing was approved',
    'Your listing is published and ready to welcome guests.',
    'View listing',
  ],
  listing_rejected: [
    'Listing update',
    'Your listing needs changes',
    'Review the feedback, update your listing and submit it again.',
    'Edit listing',
  ],
  security_alert: [
    'Account security',
    'Security alert',
    'We detected a change to your account. Review your account security and reset your password if you did not make this change.',
    'Review security',
  ],
  booking_updated: [
    'Reservation update',
    'Your reservation was updated',
    'The reservation status has changed. Open the reservation for its current details.',
    'View reservation',
  ],
  report_updated: [
    'Support update',
    'Your report was updated',
    'Support has updated your report. Review the outcome in your support request.',
    'View support request',
  ],
};
export function emailTemplate({ type = 'booking_updated', subject, message, link, action }) {
  const [eyebrow, defaultSubject, defaultMessage, defaultAction] =
    emailTypes[type] ?? emailTypes.booking_updated;
  subject ??= defaultSubject;
  message ??= defaultMessage;
  action ??= defaultAction;
  const safeLink = /^https?:\/\//i.test(link ?? '') ? link : null;
  const mandatory = [
    'security_alert',
    'verify_email',
    'duplicate_signup',
    'password_reset',
    'password_reset_confirmation',
  ].includes(type);
  const footer = mandatory
    ? 'Account security emails are always enabled.'
    : 'Manage your email preferences in Account → Notifications.';
  return {
    subject,
    text: `${subject}\n\n${message}${safeLink ? `\n\n${action}: ${safeLink}` : ''}\n\n${footer}\n\nebd bn'b`,
    html: `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title><style>@media(max-width:480px){.outer{padding:16px!important}.content{padding:24px!important}h1{font-size:26px!important}}</style></head><body style="margin:0;background:#FAF7F2;color:#1F2328;font-family:Arial,sans-serif"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td class="outer" style="padding:40px 24px"><main style="max-width:560px;margin:0 auto"><p style="font-size:24px;font-weight:700;color:#0B6564;margin:0 0 24px">ebd bn'b<span style="color:#C85134">.</span></p><div class="content" style="background:#fff;padding:40px;border:1px solid #E2DDD5;border-radius:16px"><p style="font-size:12px;letter-spacing:1px;font-weight:bold;color:#0B6564;text-transform:uppercase;margin:0 0 16px">${escapeHtml(eyebrow)}</p><h1 style="font-size:32px;line-height:1.2;margin:0 0 24px;overflow-wrap:anywhere">${escapeHtml(subject)}</h1><p style="font-size:16px;line-height:1.7;margin:0 0 24px;white-space:pre-line;overflow-wrap:anywhere">${escapeHtml(message)}</p>${safeLink ? `<a href="${escapeHtml(safeLink)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;box-sizing:border-box;max-width:100%;padding:16px 24px;background:#0B6564;color:#fff;border-radius:12px;font-weight:bold;text-decoration:none;line-height:1.5;overflow-wrap:anywhere">${escapeHtml(action)} →</a>` : ''}</div><p style="font-size:13px;line-height:1.6;color:#5F625F;margin:24px 0 8px">${footer}</p><p style="font-size:13px;line-height:1.6;color:#5F625F;margin:0">Thoughtful stays. Real connections.<br>ebd bn'b · Your place to feel at home.</p></main></td></tr></table></body></html>`,
  };
}
