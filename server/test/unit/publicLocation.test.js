import { it, expect } from 'vitest';
import { offsetLocation } from '../../src/utils/publicLocation.js';
it('derives a stable secret-bound point 150–400 metres away', () => {
  const original = [31.2243, 30.0617];
  const radians = (value) => (value * Math.PI) / 180;
  for (let index = 0; index < 100; index++) {
    const point = offsetLocation(String(index), original, 'test-secret');
    expect(point).toEqual(offsetLocation(String(index), original, 'test-secret'));
    expect(point).not.toEqual(offsetLocation(String(index), original, 'different-secret'));
    const [lon, lat] = point.coordinates;
    const distance =
      6371000 *
      2 *
      Math.asin(
        Math.sqrt(
          Math.sin(radians(lat - original[1]) / 2) ** 2 +
            Math.cos(radians(lat)) *
              Math.cos(radians(original[1])) *
              Math.sin(radians(lon - original[0]) / 2) ** 2,
        ),
      );
    expect(distance).toBeGreaterThanOrEqual(150);
    expect(distance).toBeLessThanOrEqual(400);
  }
});
