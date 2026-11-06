import { suggestStudentUsername, suggestTeacherUsername } from '@semblee/shared';
import { freeUsername } from '@/features/accounts/service';
import { requirePermission } from '@/server/authz';
import { route } from '@/server/http';

export const GET = route(async (request) => {
  await requirePermission(request, 'student.manage');
  const params = new URL(request.url).searchParams;
  const name = params.get('name');
  const base = name
    ? suggestTeacherUsername(name)
    : suggestStudentUsername(params.get('first') ?? '', params.get('last') ?? '');
  return { username: base ? await freeUsername(base) : '' };
});
