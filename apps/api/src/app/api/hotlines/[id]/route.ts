import { HotlineInput, normalizePhone } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { hotline } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'hotline.edit');
  const input = await readBody(request, HotlineInput);
  await db
    .update(hotline)
    .set({
      name: input.name,
      number: normalizePhone(input.number),
      description: input.description || null,
    })
    .where(and(eq(hotline.id, id), eq(hotline.schoolId, admin.schoolId)));
  return { ok: true };
});

export const DELETE = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'hotline.edit');
  await db
    .update(hotline)
    .set({ archivedAt: new Date() })
    .where(and(eq(hotline.id, id), eq(hotline.schoolId, admin.schoolId)));
  return { ok: true };
});
