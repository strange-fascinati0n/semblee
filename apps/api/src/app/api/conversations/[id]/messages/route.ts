import { MessageInput } from '@semblee/shared';
import { conversationItem, loadMessages, loadReadable, sendMessage } from '@/features/chat/queries';
import { toViewer } from '@/features/chat/viewer';
import { requirePermission } from '@/server/authz';
import { readBody, route } from '@/server/http';

/** A chat and its newest 100 messages, for its people only. */
export const GET = route<{ id: string }>(async (request, { id }) => {
  const viewer = toViewer(await requirePermission(request, 'chat.use'));
  await loadReadable(viewer, id);
  const [item, messages] = await Promise.all([
    conversationItem(viewer, id),
    loadMessages(id, viewer.id),
  ]);
  return { conversation: item, messages };
});

export const POST = route<{ id: string }>(async (request, { id }) => {
  const viewer = toViewer(await requirePermission(request, 'chat.use'));
  const { text } = await readBody(request, MessageInput);
  const target = await loadReadable(viewer, id);
  await sendMessage(viewer, target, text);
  return { ok: true };
});
