import { ReorderInput } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { hotline } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const PUT = route(async (request) => {
  await requirePermission(request, 'hotline.edit');
  const { ids } = await readBody(request, ReorderInput);
  await Promise.all(
    ids.map((id, sortOrder) => db.update(hotline).set({ sortOrder }).where(eq(hotline.id, id))),
  );
  return { ok: true };
});
