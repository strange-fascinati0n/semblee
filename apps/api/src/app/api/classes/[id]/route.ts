import { UpdateClassInput } from '@semblee/shared';
import { and, eq, isNull, ne } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { schoolClass } from '@/server/db/schema';
import { conflict, readBody, route } from '@/server/http';

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  await requirePermission(request, 'teacher.manage');
  const input = await readBody(request, UpdateClassInput);
  if (input.adviserId) {
    const [taken] = await db
      .select({ id: schoolClass.id })
      .from(schoolClass)
      .where(
        and(
          eq(schoolClass.adviserId, input.adviserId),
          isNull(schoolClass.archivedAt),
          ne(schoolClass.id, id),
        ),
      );
    if (taken) throw conflict('That teacher already advises a class.');
  }
  await db.update(schoolClass).set(input).where(eq(schoolClass.id, id));
  await classChanged(id, 'summary');
  return { ok: true };
});
