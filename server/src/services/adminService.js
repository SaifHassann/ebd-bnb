import { emailSchema } from '@ebd/shared';
import { User } from '../models/User.js';
import { AppError } from '../utils/AppError.js';

// Internal operation shared by the CLI and seed; never exposed through a route.
export async function promoteAdmin(email) {
  const result = emailSchema.safeParse(email);
  if (!result.success) throw new AppError(400, 'INVALID_EMAIL', 'Provide a valid email');
  const user = await User.findOneAndUpdate(
    { email: result.data, status: 'active' },
    { $addToSet: { roles: 'admin' } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'Active user not found');
  return user.toJSON();
}
