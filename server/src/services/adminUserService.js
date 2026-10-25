import mongoose from 'mongoose';
import { Session } from '../models/Session.js';
import { AdminNote } from '../models/AdminNote.js';
import { findAdminUser } from './adminReadService.js';
import { revokeUserSessions } from './sessionService.js';
import { createPasswordResetToken, deliverPasswordReset } from './authService.js';
import { recordAudit } from './auditService.js';
import { selfUser } from '../utils/userDto.js';
import { now } from '../utils/clock.js';
import { AppError } from '../utils/AppError.js';
const trusted = mongoose.trusted;
async function touchUser(user, transaction) {
  user.updatedAt = now();
  user.markModified('updatedAt');
  await user.save({ session: transaction });
}
export async function changeUserStatus(id, input, actor, context = {}) {
  const result = await mongoose.connection.transaction(async (transaction) => {
    const user = await findAdminUser(id, transaction);
    if (String(user._id) === String(actor._id) || user.roles.includes('admin'))
      throw new AppError(
        403,
        'ADMIN_PROTECTED',
        'Admin accounts cannot be suspended or reactivated here',
      );
    if (user.status === 'deleted' || user.status === input.status)
      throw new AppError(409, 'INVALID_USER_STATE', 'This account cannot make that status change');
    const before = { status: user.status };
    user.status = input.status;
    user.suspendedReason = input.status === 'suspended' ? input.reason : undefined;
    await user.save({ session: transaction });
    if (input.status === 'suspended') await revokeUserSessions(id, transaction);
    await recordAudit(
      actor._id,
      'user.status',
      'user',
      id,
      input.reason,
      before,
      { status: user.status },
      transaction,
    );
    return selfUser(user);
  });
  if (input.status === 'suspended') context.io?.in(`user:${id}`).disconnectSockets(true);
  return result;
}
export async function forceSignOut(id, sessionId, input, actor, context = {}) {
  let familyId;
  const outcome = await mongoose.connection.transaction(async (transaction) => {
    const user = await findAdminUser(id, transaction);
    // Contend with login/rotation/account changes so no concurrent session escapes revocation.
    await touchUser(user, transaction);
    const filter = { userId: id, revokedAt: null, expiresAt: trusted({ $gt: now() }) };
    if (sessionId) {
      const selected = await Session.findOne({ _id: sessionId, userId: id })
        .session(transaction)
        .lean();
      if (!selected) throw new AppError(404, 'SESSION_NOT_FOUND', 'Session not found');
      filter.familyId = selected.familyId;
      familyId = selected.familyId;
    }
    const result = await Session.updateMany(
      filter,
      { $set: { revokedAt: now() } },
      { session: transaction },
    );
    await recordAudit(
      actor._id,
      'user.sessions.revoke',
      'user',
      id,
      input.reason,
      { activeSessions: result.modifiedCount },
      { activeSessions: 0, scope: sessionId ? 'device' : 'all' },
      transaction,
    );
    return { message: 'Sessions signed out', revoked: result.modifiedCount };
  });
  context.io?.in(familyId ? `session:${familyId}` : `user:${id}`).disconnectSockets(true);
  return outcome;
}
export async function addAdminNote(id, input, actor) {
  return mongoose.connection.transaction(async (transaction) => {
    await findAdminUser(id, transaction);
    const [note] = await AdminNote.create([{ userId: id, actorId: actor._id, text: input.text }], {
      session: transaction,
    });
    await recordAudit(
      actor._id,
      'user.note',
      'user',
      id,
      'Internal note added',
      {},
      { noteId: String(note._id) },
      transaction,
    );
    return { _id: note._id, actorId: note.actorId, text: note.text, createdAt: note.createdAt };
  });
}
export async function adminPasswordReset(id, input, actor, context) {
  const result = await mongoose.connection.transaction(async (transaction) => {
    const user = await findAdminUser(id, transaction);
    if (user.status !== 'active')
      throw new AppError(
        409,
        'INVALID_USER_STATE',
        'Reactivate the account before sending a reset email',
      );
    const token = await createPasswordResetToken(user, transaction);
    await recordAudit(
      actor._id,
      'user.password-reset',
      'user',
      id,
      input.reason,
      {},
      { resetRequested: true },
      transaction,
    );
    return { token, email: user.email };
  });
  await deliverPasswordReset(result.email, result.token, context);
  return { message: 'Password reset email requested' };
}
