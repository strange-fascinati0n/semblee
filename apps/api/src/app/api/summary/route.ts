import { buildSummary } from '@/features/summary/queries';
import { requirePermission } from '@/server/authz';
import { route } from '@/server/http';

export const GET = route(async (request) => {
  const viewer = await requirePermission(request, 'summary.view');
  return buildSummary(viewer.schoolId);
});
