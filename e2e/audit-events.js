export function expectedAuditDenial({ url, status }, dataset, role) {
  const path = new URL(url).pathname;
  if (role === 'visitor' && status === 401 && ['/api/auth/me', '/api/auth/refresh'].includes(path))
    return 'Visitor has no session';
  const resource = /^\/api\/(bookings|conversations|wishlists)\/[a-f\d]{24}(\/.*)?$/.exec(path);
  if (status === 403 && resource) {
    if (role === 'unverified') return 'Unverified audit identity does not own seeded records';
    if (resource[1] === 'wishlists' && ['host', 'admin'].includes(role))
      return 'Seed wishlist belongs to the guest';
    if (role === 'admin' && resource[1] === 'conversations')
      return 'Admin is not a conversation participant';
    if (role === 'admin' && resource[1] === 'bookings' && resource[2] === '/reviews')
      return 'Admin is not a review author';
  }
  if (
    status === 403 &&
    role === 'guest' &&
    /^\/api\/hosting\/listings\/[a-f\d]{24}\/calendar$/.test(path)
  )
    return 'Private calendar requires the host role';
  if (
    dataset === 'identity-only' &&
    status === 404 &&
    /^\/api\/(?:listings|bookings|conversations|wishlists|hosting\/listings|admin\/(?:bookings|reports))\/[a-f\d]{24}(?:\/.*)?$/.test(
      path,
    )
  )
    return 'Business record deliberately absent';
  return null;
}

export function expectedConsoleDiagnostic(error, observedDenials) {
  if (!error.text.startsWith('Failed to load resource:')) return null;
  const status = Number(error.text.match(/status of (\d{3})\b/)?.[1]);
  return observedDenials.get(`${error.url}|${status}`) ?? null;
}
