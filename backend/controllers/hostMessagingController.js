import * as service from '../services/hostMessagingService.js';
export async function listReplies(req, res) {
  res.json(await service.listQuickReplies(req.validated.query, req.auth.user));
}
export async function createReply(req, res) {
  res.status(201).json(await service.createQuickReply(req.validated.body, req.auth.user));
}
export async function updateReply(req, res) {
  res.json(
    await service.updateQuickReply(req.validated.params.id, req.validated.body, req.auth.user),
  );
}
export async function deleteReply(req, res) {
  await service.deleteQuickReply(req.validated.params.id, req.auth.user);
  res.status(204).end();
}
export async function previewReply(req, res) {
  res.json(
    await service.previewQuickReply(
      req.validated.params.id,
      req.validated.body,
      req.auth.user,
      req.app.locals,
    ),
  );
}
export async function listScheduled(req, res) {
  res.json(await service.listScheduledMessages(req.validated.query, req.auth.user, req.app.locals));
}
export async function previewScheduled(req, res) {
  res.json(await service.previewScheduledMessage(req.validated.body, req.auth.user));
}
export async function createScheduled(req, res) {
  res.status(201).json(await service.createScheduledMessage(req.validated.body, req.auth.user));
}
export async function cancelScheduled(req, res) {
  await service.cancelScheduledMessage(req.validated.params.id, req.auth.user);
  res.status(204).end();
}
