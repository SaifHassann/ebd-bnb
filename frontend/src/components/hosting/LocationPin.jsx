import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
const icon = L.divIcon({
  className: 'host-pin',
  html: '<span aria-hidden="true">●</span>',
  iconSize: [44, 44],
  iconAnchor: [22, 22],
});
function Pin({ position, onChange }) {
  const map = useMap();
  useEffect(() => {
    map.panTo(position);
  }, [map, position]);
  useMapEvents({
    click(event) {
      onChange(event.latlng);
    },
  });
  return (
    <Marker
      position={position}
      draggable
      title="Property location pin"
      icon={icon}
      eventHandlers={{
        dragend: (event) => onChange(event.target.getLatLng()),
      }}
    />
  );
}
export function LocationPin({ latitude, longitude, onChange }) {
  const [failed, setFailed] = useState(false);
  const position =
    Number.isFinite(Number(latitude)) &&
    latitude !== '' &&
    Number.isFinite(Number(longitude)) &&
    longitude !== ''
      ? [Number(latitude), Number(longitude)]
      : [30.04, 31.24];
  return (
    <>
      <p>Click the map or drag the pin. The coordinate fields also work with a keyboard.</p>
      <div className="host-pin-map">
        <MapContainer center={position} zoom={13} scrollWheelZoom={false}>
          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            eventHandlers={{
              tileerror: () => setFailed(true),
            }}
          />
          <Pin position={position} onChange={onChange} />
        </MapContainer>
      </div>
      {failed && (
        <p role="status">Map tiles are unavailable. Enter latitude and longitude below.</p>
      )}
    </>
  );
}
