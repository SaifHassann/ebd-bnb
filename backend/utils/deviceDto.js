import { UAParser } from 'ua-parser-js';
export function approximateIp(value = '') {
  const ip = value.replace(/^::ffff:/, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(ip)) return ip.split('.').slice(0, 3).join('.') + '.x';
  if (ip.includes(':')) return ip.split(':').slice(0, 3).join(':') + ':…';
  return 'Unavailable';
}
export function deviceDto(session, familyId) {
  const parsed = new UAParser(session.userAgent ?? '').getResult();
  return {
    _id: session._id,
    device: parsed.device.model || parsed.device.type || 'Computer',
    browser: parsed.browser.name || 'Unknown browser',
    operatingSystem: parsed.os.name || 'Unknown system',
    approximateIp: approximateIp(session.ip),
    createdAt: session.startedAt || session.createdAt,
    authenticatedAt: session.authenticatedAt,
    lastUsedAt: session.lastUsedAt,
    expiresAt: session.expiresAt,
    current: Boolean(familyId) && session.familyId === familyId,
  };
}
