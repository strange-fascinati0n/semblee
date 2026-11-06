import { buildSummary } from '@/features/summary/queries';
import { requirePermission } from '@/server/authz';
import { route } from '@/server/http';

export const GET = route(async (request) => {
  await requirePermission(request, 'summary.view');
  return buildSummary();
});
