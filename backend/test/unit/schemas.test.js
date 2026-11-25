import { expect, it } from 'vitest';
import { paginationSchema, objectIdSchema } from '@ebd/shared';
it('validates pagination defaults and rejects operator-shaped and unbounded input', () => {
  expect(paginationSchema.parse({})).toEqual({ page: 1, limit: 20 });
  expect(paginationSchema.parse({ page: '2', limit: '50' })).toEqual({ page: 2, limit: 50 });
  for (const value of [{ page: 0 }, { limit: 51 }, { page: { $gt: 0 } }, { $where: 'secret' }])
    expect(paginationSchema.safeParse(value).success).toBe(false);
});
it('distinguishes syntactically valid ObjectIds from malformed IDs', () => {
  expect(objectIdSchema.safeParse('507f1f77bcf86cd799439011').success).toBe(true);
  expect(objectIdSchema.safeParse('abc').success).toBe(false);
});
