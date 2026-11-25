import { User } from '../models/User.js';

// Rename the stored bcrypt bytes in place. An account that already has a current
// password keeps it if this migration races another startup or a password change.
export async function migrateLegacyPasswords() {
  await User.collection.updateMany(
    { passwordHash: { $type: 'string' }, password: { $exists: false } },
    { $rename: { passwordHash: 'password' } },
  );
  await User.collection.updateMany(
    { passwordHash: { $exists: true }, password: { $type: 'string' } },
    { $unset: { passwordHash: '' } },
  );
}
