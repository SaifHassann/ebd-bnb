export function loginDestination(user) {
  if (user.roles.includes('admin') && !user.modeChosenAt) return '/admin';
  if (user.preferredMode === 'hosting' && user.emailVerifiedAt)
    return user.roles.includes('host') ? '/hosting' : '/hosting/listings';
  return '/';
}
