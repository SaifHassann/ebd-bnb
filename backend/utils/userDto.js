export const selfUserProjection =
  'firstName lastName email emailVerifiedAt avatar.url bio languages homeCity roles status preferredMode modeChosenAt notificationPrefs hostStats createdAt updatedAt';
export function selfUser(user) {
  return Object.fromEntries(
    [
      ['_id', user._id],
      ['name', [user.firstName, user.lastName].filter(Boolean).join(' ')],
      ['firstName', user.firstName],
      ['lastName', user.lastName],
      ['email', user.email],
      ['emailVerifiedAt', user.emailVerifiedAt],
      ['avatar', user.avatar?.url ? { url: user.avatar.url } : undefined],
      ...[
        'bio',
        'languages',
        'homeCity',
        'roles',
        'status',
        'preferredMode',
        'modeChosenAt',
        'notificationPrefs',
        'hostStats',
        'createdAt',
        'updatedAt',
      ].map((key) => [key, user[key]]),
    ].filter(([, value]) => value !== undefined),
  );
}
