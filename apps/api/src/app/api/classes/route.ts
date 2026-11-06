import { CreateClassInput, type ClassItem } from '@semblee/shared';
import { and, count, eq, isNull } from 'drizzle-orm';
import { listClasses } from '@/features/summary/queries';
import { requirePermission } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { schoolClass, studentProfile, user } from '@/server/db/schema';
import { conflict, readBody, route } from '@/server/http';

export const GET = route(async (request) => {
  await requirePermission(request, 'summary.view');
  const [classes, counts] = await Promise.all([
    listClasses(),
    db
      .select({ classId: studentProfile.classId, total: count() })
      .from(studentProfile)
      .innerJoin(user, eq(user.id, studentProfile.userId))
      .where(isNull(user.archivedAt))
      .groupBy(studentProfile.classId),
  ]);
  const totals = new Map(counts.map((row) => [row.classId, row.total]));
  const items: ClassItem[] = classes.map((item) => ({
    ...item,
    studentCount: totals.get(item.id) ?? 0,
  }));
  return { classes: items };
});

export const POST = route(async (request) => {
  await requirePermission(request, 'teacher.manage');
  const input = await readBody(request, CreateClassInput);
  const [existing] = await db
    .select({ id: schoolClass.id })
    .from(schoolClass)
    .where(
      and(
        eq(schoolClass.grade, input.grade),
        eq(schoolClass.section, input.section),
        isNull(schoolClass.archivedAt),
      ),
    );
  if (existing) throw conflict('That class already exists.');
  const [created] = await db
    .insert(schoolClass)
    .values({
      grade: input.grade,
      section: input.section,
      adviserId: input.adviserId ?? null,
      homeRoomId: input.homeRoomId ?? null,
    })
    .returning({ id: schoolClass.id });
  await classChanged(null, 'summary');
  return { id: created!.id };
});
