import { AuditLog } from '../models/AuditLog.js';
// Callers supply explicit, credential-free before/after shapes, never model dumps.
export async function recordAudit(
  actorId,
  action,
  targetType,
  targetId,
  reason,
  before,
  after,
  transaction,
) {
  await AuditLog.create(
    [{ actorId, action, targetType, targetId: String(targetId), reason, before, after }],
    { session: transaction },
  );
}
