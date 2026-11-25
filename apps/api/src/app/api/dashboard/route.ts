import { DashboardResponse } from '@semblee/shared';
import { buildAdminDashboard, buildTeacherDashboard } from '@/features/dashboard/queries';
import { requireClassAccess, requirePermission } from '@/server/authz';
import { route } from '@/server/http';

/** Home dashboard numbers. Students are refused; a teacher sees their own class only. */
export const GET = route(async (request) => {
  const viewer = await requirePermission(request, 'dashboard.view');
  if (viewer.role === 'admin') {
    return DashboardResponse.parse(await buildAdminDashboard(viewer.schoolId));
  }
  if (viewer.classId) await requireClassAccess(request, 'dashboard.view', viewer.classId);
  return DashboardResponse.parse(await buildTeacherDashboard(viewer.schoolId, viewer.classId));
});
