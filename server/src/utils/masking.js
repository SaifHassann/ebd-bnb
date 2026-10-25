const hidden = '[hidden until booking is confirmed]';
export function maskContact(text) {
  return text
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, hidden)
    .replace(
      /\b(?:https?:\/\/|www\.)[^\s<]+|\b(?:[a-z0-9-]+\.)+[a-z]{2,63}\b(?:\/[^\s<]*)?/gi,
      hidden,
    )
    .replace(/(?:\+?\d|\(\d{2,4}\))[\d ().-]{6,}\d/g, (candidate) => {
      const digits = candidate.replace(/\D/g, '').length;
      return digits >= 10 && digits <= 15 ? hidden : candidate;
    });
}
