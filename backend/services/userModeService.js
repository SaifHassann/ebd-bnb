import { now } from '../utils/clock.js';
import { User } from '../models/User.js';
import { selfUser } from '../utils/userDto.js';
import { AppError } from '../utils/AppError.js';
export async function setMode(actor, { mode }) {
  if (mode === 'hosting' && !actor.emailVerifiedAt)
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Verify your email to continue');
  const user = await User.findOneAndUpdate(
    { _id: actor._id, status: 'active' },
    { $set: { preferredMode: mode, modeChosenAt: now() } },
    { returnDocument: 'after' },
  );
  if (!user) throw new AppError(401, 'SESSION_REVOKED', 'Please sign in again');
  return { user: selfUser(user) };
}
