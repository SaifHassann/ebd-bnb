import { getHealth, getPublicConfig } from '../services/platformService.js';
export function health(_req, res) {
  const result = getHealth();
  res.status(result.db === 'up' ? 200 : 503).json(result);
}
export function config(_req, res) {
  res.status(200).json(getPublicConfig(res.app.locals.env));
}
