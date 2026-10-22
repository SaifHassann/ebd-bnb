export const escapeHtml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
export function emailTemplate({ subject, message, link, action }) {
  return {
    subject,
    text: `${message}${link ? `\n\n${action}: ${link}` : ''}\n\nebd bn'b`,
    html: `<!doctype html><html lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="font-family:Arial,sans-serif;background:#FAF7F2;color:#1F2328;padding:24px"><main style="max-width:560px;margin:auto;background:white;padding:32px;border-radius:16px"><p style="color:#0B6564;font-weight:bold">ebd bn'b</p><h1>${escapeHtml(subject)}</h1><p>${escapeHtml(message)}</p>${link ? `<p><a href="${escapeHtml(link)}" target="_blank" rel="noopener noreferrer" style="color:#0B6564">${escapeHtml(action)}</a></p>` : ''}</main></body></html>`,
  };
}
