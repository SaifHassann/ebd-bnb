import { useState } from 'react';

export function ListingPhoto({ src, alt }) {
  const [failedSource, setFailedSource] = useState(null);
  if (!src || failedSource === src)
    return (
      <div
        className="listing-photo photo-unavailable"
        role="img"
        aria-label={`${alt}. Photo unavailable`}
      >
        <span>Photo unavailable</span>
      </div>
    );
  return (
    <img
      className="listing-photo"
      src={src}
      alt={alt}
      loading="lazy"
      width="1200"
      height="800"
      onError={() => setFailedSource(src)}
    />
  );
}
