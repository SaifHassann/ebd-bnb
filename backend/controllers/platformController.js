import { getHealth, getPublicConfig } from '../services/platformService.js';
export function health(_req, res) {
  res.json({ status: 'ok' });
}
export function diagnostics(_req, res) {
  const result = getHealth();
  res.status(result.db === 'up' ? 200 : 503).json(result);
}
export async function config(_req, res) {
  res.status(200).json(await getPublicConfig(res.app.locals.env));
}
