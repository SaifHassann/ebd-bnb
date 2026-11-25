import { useState } from 'react';
const tones = ['avatar-teal', 'avatar-blue', 'avatar-plum', 'avatar-rust'];
export function Avatar({ user, large = false }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const url = typeof user?.avatar === 'string' ? user.avatar : user?.avatar?.url;
  const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'Guest';
  const color =
    [...String(user?._id ?? name)].reduce((sum, char) => sum + char.charCodeAt(0), 0) %
    tones.length;
  return url && failedUrl !== url ? (
    <img
      className={`user-avatar ${large ? 'avatar-large' : ''}`}
      src={url}
      alt={name}
      onError={() => setFailedUrl(url)}
    />
  ) : (
    <span
      aria-label={name}
      role="img"
      className={`user-avatar ${tones[color]} ${large ? 'avatar-large' : ''}`}
    >
      {[user?.firstName, user?.lastName]
        .filter(Boolean)
        .map((word) => word[0])
        .join('')
        .slice(0, 2)
        .toUpperCase() || 'G'}
    </span>
  );
}
