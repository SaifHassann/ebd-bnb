import { createHash, randomBytes } from 'node:crypto';
export const opaqueToken = () => randomBytes(32).toString('hex');
export const hashToken = (token) => createHash('sha256').update(token).digest('hex');
