import mongoose from 'mongoose';
import { PlatformSettings } from '../models/PlatformSettings.js';
import { recordAudit } from './auditService.js';
function defaults(env) {
  return {
    approvalRequired: false,
    fees: {
      guestBps: env.SERVICE_FEE_GUEST_BPS,
      hostBps: env.SERVICE_FEE_HOST_BPS,
      taxBps: env.TAX_BPS,
    },
    announcement: { enabled: false, text: '' },
  };
}
export async function effectiveSettings(env, transaction = null) {
  const settings = await PlatformSettings.findOne({ key: 'platform' }).session(transaction).lean();
  return settings
    ? {
        fees: settings.fees,
        announcement: settings.announcement,
        approvalRequired: settings.approvalRequired ?? false,
      }
    : defaults(env);
}
export async function updateSettings(input, actor, env) {
  return mongoose.connection.transaction(async (transaction) => {
    const before = await effectiveSettings(env, transaction);
    const after = {
      fees: input.fees,
      announcement: input.announcement,
      approvalRequired: input.approvalRequired ?? before.approvalRequired,
    };
    await PlatformSettings.updateOne(
      { key: 'platform' },
      { $set: after },
      { upsert: true, runValidators: true, session: transaction },
    );
    await recordAudit(
      actor._id,
      'settings.update',
      'settings',
      'platform',
      input.reason,
      before,
      after,
      transaction,
    );
    return after;
  });
}
