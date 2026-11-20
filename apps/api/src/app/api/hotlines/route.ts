import { HotlineInput, normalizePhone } from '@semblee/shared';
import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { hotline } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const GET = route(async (request) => {
  const viewer = await requirePermission(request, 'hotline.view');
  const hotlines = await db
    .select({
      id: hotline.id,
      name: hotline.name,
      number: hotline.number,
      description: hotline.description,
      sortOrder: hotline.sortOrder,
    })
    .from(hotline)
    .where(and(isNull(hotline.archivedAt), eq(hotline.schoolId, viewer.schoolId)))
    .orderBy(asc(hotline.sortOrder), asc(hotline.createdAt));
  return { hotlines };
});

export const POST = route(async (request) => {
  const admin = await requirePermission(request, 'hotline.edit');
  const input = await readBody(request, HotlineInput);
  const [{ next } = { next: 0 }] = await db
    .select({ next: sql<number>`coalesce(max(${hotline.sortOrder}), -1) + 1` })
    .from(hotline)
    .where(eq(hotline.schoolId, admin.schoolId));
  await db.insert(hotline).values({
    name: input.name,
    number: normalizePhone(input.number),
    description: input.description || null,
    sortOrder: next,
    schoolId: admin.schoolId,
  });
  return { ok: true };
});
