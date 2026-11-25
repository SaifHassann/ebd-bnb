import { createGeocoder } from '../providers/geocoding/index.js';
export async function geocode(input, env) {
  return createGeocoder(env)(input.q);
}
