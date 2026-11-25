import { setMode } from '../services/userModeService.js';
export async function mode(req, res) {
  res.json(await setMode(req.auth.user, req.validated.body));
}
