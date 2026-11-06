import { HotlineInput, normalizePhone } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { hotline } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  await requirePermission(request, 'hotline.edit');
  const input = await readBody(request, HotlineInput);
  await db
    .update(hotline)
    .set({
      name: input.name,
      number: normalizePhone(input.number),
      description: input.description || null,
    })
    .where(eq(hotline.id, id));
  return { ok: true };
});

export const DELETE = route<{ id: string }>(async (request, { id }) => {
  await requirePermission(request, 'hotline.edit');
  await db.update(hotline).set({ archivedAt: new Date() }).where(eq(hotline.id, id));
  return { ok: true };
});
