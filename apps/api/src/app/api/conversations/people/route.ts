import { chatPeople } from '@/features/chat/queries';
import { toViewer } from '@/features/chat/viewer';
import { requirePermission } from '@/server/authz';
import { route } from '@/server/http';

/** Who this viewer may start a one-to-one with. */
export const GET = route(async (request) => {
  const viewer = toViewer(await requirePermission(request, 'chat.use'));
  return { people: await chatPeople(viewer) };
});
