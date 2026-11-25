import * as profiles from '../services/profileService.js';
export async function detail(req, res) {
  res.json(await profiles.publicProfile(req.validated.params.id));
}
export async function listings(req, res) {
  res.json(
    await profiles.profileListings(req.validated.params.id, req.validated.query, req.app.locals),
  );
}
export async function update(req, res) {
  res.json(await profiles.updateProfile(req.validated.body, req.auth.user));
}
export async function avatar(req, res) {
  res.json(await profiles.updateAvatar(req.file, req.auth.user, req.app.locals));
}
