import { UploadInput } from '@semblee/shared';
import { requirePermission } from '@/server/authz';
import { readBody, route } from '@/server/http';
import { createUploadUrl } from '@/server/storage';

export const POST = route(async (request) => {
  const admin = await requirePermission(request, 'plan.edit');
  return createUploadUrl(admin.schoolId, await readBody(request, UploadInput));
});
