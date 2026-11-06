import { UploadInput } from '@semblee/shared';
import { requirePermission } from '@/server/authz';
import { readBody, route } from '@/server/http';
import { createUploadUrl } from '@/server/storage';

export const POST = route(async (request) => {
  await requirePermission(request, 'plan.edit');
  return createUploadUrl(await readBody(request, UploadInput));
});
