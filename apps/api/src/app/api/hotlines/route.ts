import { HotlineInput, normalizePhone } from '@semblee/shared';
import { asc, isNull, sql } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { hotline } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const GET = route(async (request) => {
  await requirePermission(request, 'hotline.view');
  const hotlines = await db
    .select({
      id: hotline.id,
      name: hotline.name,
      number: hotline.number,
      description: hotline.description,
      sortOrder: hotline.sortOrder,
    })
    .from(hotline)
    .where(isNull(hotline.archivedAt))
    .orderBy(asc(hotline.sortOrder), asc(hotline.createdAt));
  return { hotlines };
});

export const POST = route(async (request) => {
  await requirePermission(request, 'hotline.edit');
  const input = await readBody(request, HotlineInput);
  const [{ next } = { next: 0 }] = await db
    .select({ next: sql<number>`coalesce(max(${hotline.sortOrder}), -1) + 1` })
    .from(hotline);
  await db.insert(hotline).values({
    name: input.name,
    number: normalizePhone(input.number),
    description: input.description || null,
    sortOrder: next,
  });
  return { ok: true };
});
