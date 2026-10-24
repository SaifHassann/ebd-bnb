import { useState } from 'react';

export function ListingPhoto({
  src,
  widths,
  alt,
  sizes = '(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw',
}) {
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
      srcSet={
        widths
          ? Object.entries(widths)
              .map(([width, url]) => `${url} ${width}w`)
              .join(', ')
          : undefined
      }
      sizes={widths ? sizes : undefined}
      alt={alt}
      loading="lazy"
      width="1200"
      height="800"
      onError={() => setFailedSource(src)}
    />
  );
}
