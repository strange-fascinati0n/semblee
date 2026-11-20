import { schoolUsername, suggestStudentUsername, suggestTeacherUsername } from '@semblee/shared';
import { freeUsername } from '@/features/accounts/service';
import { requirePermission } from '@/server/authz';
import { route } from '@/server/http';
import { getSchool } from '@/server/school';

export const GET = route(async (request) => {
  const viewer = await requirePermission(request, 'student.manage');
  const params = new URL(request.url).searchParams;
  const name = params.get('name');
  const base = name
    ? suggestTeacherUsername(name)
    : suggestStudentUsername(params.get('first') ?? '', params.get('last') ?? '');
  // New usernames start with the school code; uniqueness is checked across all schools.
  const prefixed = schoolUsername((await getSchool(viewer.schoolId)).code, base);
  return { username: prefixed ? await freeUsername(prefixed) : '' };
});
