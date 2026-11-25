import { loadReadable, markRead } from '@/features/chat/queries';
import { toViewer } from '@/features/chat/viewer';
import { requirePermission } from '@/server/authz';
import { route } from '@/server/http';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const viewer = toViewer(await requirePermission(request, 'chat.use'));
  await loadReadable(viewer, id);
  await markRead(viewer.id, id);
  return { ok: true };
});
