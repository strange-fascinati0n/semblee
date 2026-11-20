import { UpdateClassInput } from '@semblee/shared';
import { and, eq, isNull, ne } from 'drizzle-orm';
import { requireGradeAllowed, requireOwnTeacher } from '@/features/classes/rules';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { schoolClass } from '@/server/db/schema';
import { conflict, readBody, route } from '@/server/http';

export const PATCH = route<{ id: string }>(async (request, { id }) => {
  // The class scope makes another school's class answer as not found.
  const admin = await requirePermission(request, 'teacher.manage', { kind: 'class', classId: id });
  const input = await readBody(request, UpdateClassInput);
  if (input.grade !== undefined) await requireGradeAllowed(admin.schoolId, input.grade);
  if (input.adviserId) {
    await requireOwnTeacher(input.adviserId, admin.schoolId);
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
  await db
    .update(schoolClass)
    .set(input)
    .where(and(eq(schoolClass.id, id), eq(schoolClass.schoolId, admin.schoolId)));
  await classChanged(admin.schoolId, id, 'summary');
  return { ok: true };
});
