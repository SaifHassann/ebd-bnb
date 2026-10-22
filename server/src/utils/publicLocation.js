import { createHmac } from 'node:crypto';

export function offsetLocation(id, coordinates, secret) {
  const digest = createHmac('sha256', secret).update(String(id)).digest();
  const distance = 150 + (digest.readUInt32BE(0) / 0xffffffff) * 250;
  const bearing = (digest.readUInt32BE(4) / 0xffffffff) * 2 * Math.PI;
  const [longitude, latitude] = coordinates.map((value) => (value * Math.PI) / 180);
  const arc = distance / 6371000;
  const lat = Math.asin(
    Math.sin(latitude) * Math.cos(arc) + Math.cos(latitude) * Math.sin(arc) * Math.cos(bearing),
  );
  const lon =
    longitude +
    Math.atan2(
      Math.sin(bearing) * Math.sin(arc) * Math.cos(latitude),
      Math.cos(arc) - Math.sin(latitude) * Math.sin(lat),
    );
  return {
    type: 'Point',
    coordinates: [(((lon * 180) / Math.PI + 540) % 360) - 180, (lat * 180) / Math.PI],
  };
}
