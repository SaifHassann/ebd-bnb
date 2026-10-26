import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { MapContainer, TileLayer, Marker, Popup, Circle, useMapEvents } from 'react-leaflet';
import { divIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { formatMoney } from '../../lib/format.js';
import { tripParams } from '../../lib/search.js';
import { useConfig } from '../../context/ConfigContext.jsx';
function MapEvents({ onBounds, initialBounds, maxZoom }) {
  const bounds = useRef(initialBounds);
  const map = useMapEvents({
    moveend(event) {
      const b = event.target.getBounds();
      onBounds?.(
        [
          Math.max(-180, b.getWest()),
          Math.max(-90, b.getSouth()),
          Math.min(180, b.getEast()),
          Math.min(90, b.getNorth()),
        ]
          .map((v) => v.toFixed(5))
          .join(','),
      );
    },
  });
  useEffect(() => {
    let frame;
    let fitted = false;
    // Leaflet can mount while the mobile map is hidden (a zero-sized container).
    const observer = new ResizeObserver(([entry]) => {
      if (!entry.contentRect.width || !entry.contentRect.height) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        map.invalidateSize();
        if (!fitted) {
          map.fitBounds(bounds.current, { padding: [40, 40], maxZoom });
          fitted = true;
        }
      });
    });
    observer.observe(map.getContainer());
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [map, maxZoom]);
  return null;
}
export function ListingMap({ listings, active, values = {}, onBounds, approximate = false }) {
  const { currency } = useConfig();
  const [tileError, setTileError] = useState(false);
  const points = listings
    .filter((l) => l.publicLocation?.coordinates)
    .map((l) => ({
      ...l,
      point: [l.publicLocation.coordinates[1], l.publicLocation.coordinates[0]],
    }));
  if (!points.length) return <p>No mapped stays in this area.</p>;
  return (
    <div
      className="listing-map"
      aria-label={approximate ? 'Approximate location map' : 'Map of stays'}
    >
      {tileError && (
        <p className="map-warning" role="status">
          Map tiles unavailable. Locations and the list remain usable.
        </p>
      )}
      <MapContainer
        bounds={points.map((p) => p.point)}
        boundsOptions={{
          padding: [40, 40],
          maxZoom: approximate ? 13 : 12,
        }}
        scrollWheelZoom={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{
            tileerror: () => setTileError(true),
          }}
        />
        <MapEvents
          onBounds={onBounds}
          initialBounds={points.map((p) => p.point)}
          maxZoom={approximate ? 13 : 12}
        />
        {points.map((l) =>
          approximate ? (
            <Circle
              key={l._id}
              center={l.point}
              radius={450}
              pathOptions={{
                color: '#176b60',
                fillOpacity: 0.2,
              }}
            />
          ) : (
            <Marker
              key={l._id}
              position={l.point}
              title={l.title}
              icon={divIcon({
                className: `price-pin ${active === l._id ? 'active' : ''}`,
                html: `<span>${formatMoney(l.quote ? Math.round(l.quote.discounted / l.quote.nights) : l.pricePerNight, currency)}</span>`,
                iconSize: [80, 44],
                iconAnchor: [40, 22],
              })}
            >
              <Popup>
                <strong>{l.title}</strong>
                <p>{l.address.city}</p>
                <Link to={`/rooms/${l._id}?${tripParams(values)}`}>View stay</Link>
              </Popup>
            </Marker>
          ),
        )}
      </MapContainer>
    </div>
  );
}
