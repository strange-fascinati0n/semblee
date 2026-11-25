import { canStart, StartConversationInput } from '@semblee/shared';
import { listConversations, loadPerson, openDirect } from '@/features/chat/queries';
import { toViewer } from '@/features/chat/viewer';
import { requirePermission } from '@/server/authz';
import { forbidden, readBody, route } from '@/server/http';

/** My chats: one-to-ones, my class group, and the staff group for staff. */
export const GET = route(async (request) => {
  const viewer = toViewer(await requirePermission(request, 'chat.use'));
  return { conversations: await listConversations(viewer) };
});

/** Opens (or makes) a one-to-one with someone this viewer may start a chat with. */
export const POST = route(async (request) => {
  const viewer = toViewer(await requirePermission(request, 'chat.use'));
  const { userId } = await readBody(request, StartConversationInput);
  const target = await loadPerson(userId, viewer.schoolId);
  if (!target || !canStart(viewer, target)) throw forbidden();
  return { conversationId: await openDirect(viewer.schoolId, viewer.id, target.id) };
});
