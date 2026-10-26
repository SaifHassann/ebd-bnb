import * as conversations from '../services/conversationService.js';
import * as messages from '../services/messagingService.js';
import * as notifications from '../services/notificationService.js';
export async function list(req, res) {
  res.json(
    await conversations.listConversations(req.validated.query, req.auth.user, req.app.locals),
  );
}
export async function detail(req, res) {
  res.json(
    await conversations.getConversation(req.validated.params.id, req.auth.user, req.app.locals),
  );
}
export async function create(req, res) {
  res
    .status(201)
    .json(await messages.createConversation(req.validated.body, req.auth.user, req.app.locals));
}
export async function read(req, res) {
  res.json(await messages.readConversation(req.validated.params.id, req.auth.user, req.app.locals));
}
export async function preferences(req, res) {
  res.json(await notifications.notificationPreferences(req.auth.user));
}
export async function savePreferences(req, res) {
  res.json(
    await notifications.saveNotificationPreferences(
      req.validated.body,
      req.auth.user,
      req.app.locals,
    ),
  );
}
