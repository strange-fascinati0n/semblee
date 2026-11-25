import { listReports } from '@/features/chat/reports';
import { requirePermission } from '@/server/authz';
import { route } from '@/server/http';

/** Reported chats in this school, newest first. Titles only: opening one is recorded. */
export const GET = route(async (request) => {
  const admin = await requirePermission(request, 'chat.review');
  return { reports: await listReports(admin.schoolId) };
});
