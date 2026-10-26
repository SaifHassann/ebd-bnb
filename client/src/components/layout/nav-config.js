export const shellPositions = ['brand', 'primary', 'utilities'];
export const utilityOrder = ['mode-switch', 'notifications', 'inbox', 'avatar'];
export const navConfig = {
  traveling: {
    label: 'Traveling',
    home: '/',
    navigationLabel: 'Main navigation',
    items: [
      { key: 'explore', label: 'Explore', to: '/', end: true, icon: 'Compass' },
      { key: 'wishlists', label: 'Wishlists', to: '/wishlists', signedIn: true, icon: 'Heart' },
      { key: 'trips', label: 'Trips', to: '/trips', signedIn: true, icon: 'Luggage' },
      { key: 'inbox', label: 'Inbox', to: '/inbox', signedIn: true, icon: 'MessageSquare' },
      { key: 'profile', label: 'Profile', action: 'profile', icon: 'UserRound' },
    ],
  },
  hosting: {
    label: 'Hosting',
    home: '/hosting/listings',
    navigationLabel: 'Hosting navigation',
    items: [
      { key: 'listings', label: 'Listings', to: '/hosting/listings', icon: 'House' },
      {
        key: 'reservations',
        label: 'Reservations',
        to: '/hosting/reservations',
        roles: ['host'],
        icon: 'Luggage',
      },
      {
        key: 'calendar',
        label: 'Calendar',
        to: '/hosting/calendar',
        roles: ['host', 'admin'],
        icon: 'CalendarDays',
      },
      { key: 'inbox', label: 'Inbox', to: '/hosting/inbox', icon: 'MessageSquare' },
      { key: 'reviews', label: 'Reviews', to: '/hosting/reviews', roles: ['host'], icon: 'Star' },
    ],
  },
  admin: {
    label: 'Admin',
    home: '/admin/users',
    navigationLabel: 'Admin navigation',
    items: [
      { key: 'users', label: 'Users', to: '/admin/users', icon: 'Users' },
      { key: 'listings', label: 'Listings', to: '/admin/listings', icon: 'House' },
      {
        key: 'review',
        label: 'Review queue',
        to: '/admin/listing-reviews',
        icon: 'ClipboardCheck',
      },
      { key: 'audit', label: 'Audit log', to: '/admin/audit', icon: 'History' },
      { key: 'settings', label: 'Settings', to: '/admin/settings', icon: 'Settings' },
    ],
  },
};
export function navigationFor(mode, user) {
  return navConfig[mode].items
    .map((item) =>
      item.key === 'profile' && user ? { ...item, action: undefined, to: '/account' } : item,
    )
    .filter(
      (item) =>
        (!item.signedIn || user) &&
        (!item.roles || item.roles.some((role) => user?.roles.includes(role))),
    );
}
export function utilitiesFor(mode, user) {
  const visible = {
    'mode-switch': mode !== 'traveling' || Boolean(user?.emailVerifiedAt),
    notifications: Boolean(user),
    inbox: Boolean(user),
    avatar: true,
  };
  return utilityOrder.filter((key) => visible[key]);
}
