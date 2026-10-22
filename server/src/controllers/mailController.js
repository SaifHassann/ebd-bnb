import { listDevEmails } from '../services/emailService.js';
export async function list(req, res) {
  res.json(await listDevEmails(req.validated.query));
}
