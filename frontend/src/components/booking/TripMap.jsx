import { useState } from 'react';
import { MapContainer, TileLayer, Marker } from 'react-leaflet';
import { divIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css';
export function TripMap({ location }) {
  const [failed, setFailed] = useState(false),
    point = [location.coordinates[1], location.coordinates[0]];
  return (
    <div className="listing-map" aria-label="Confirmed stay location">
      {failed && <p role="status">Map tiles unavailable. Use the address above for directions.</p>}
      <MapContainer center={point} zoom={15} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          eventHandlers={{
            tileerror: () => setFailed(true),
          }}
        />
        <Marker
          position={point}
          title="Your confirmed stay"
          icon={divIcon({
            className: 'stay-pin',
            html: '<span>⌂</span>',
            iconSize: [44, 44],
          })}
        />
      </MapContainer>
    </div>
  );
}
