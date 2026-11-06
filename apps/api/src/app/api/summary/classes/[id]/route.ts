import { buildClassDetail } from '@/features/summary/queries';
import { requirePermission } from '@/server/authz';
import { route } from '@/server/http';

export const GET = route<{ id: string }>(async (request, { id }) => {
  await requirePermission(request, 'summary.names');
  return buildClassDetail(id);
});
