import { DrillConfirmInput } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { findDrill, finishIfComplete } from '@/features/drills/queries';
import { requireClassAccess, requireUser } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { drillArrival, studentProfile } from '@/server/db/schema';
import { conflict, notFound, readBody, route } from '@/server/http';

/** An adviser's in-person check. It also covers a student with no phone. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const input = await readBody(request, DrillConfirmInput);
  const viewer = await requireUser(request);
  const row = await findDrill(id, viewer.schoolId);
  const [student] = await db
    .select({ classId: studentProfile.classId })
    .from(studentProfile)
    .where(eq(studentProfile.userId, input.studentId));
  if (!row || !student) throw notFound();
  const actor = await requireClassAccess(request, 'drill.confirm', student.classId);
  if (row.state !== 'active') throw conflict('This drill has ended.', 'drill_ended');
  if (row.scope === 'class' && row.classId !== student.classId) throw notFound();

  const now = new Date();
  if (input.confirmed) {
    await db
      .insert(drillArrival)
      .values({
        drillId: id,
        studentId: input.studentId,
        reachedAt: now,
        reportedBy: actor.id,
        confirmedBy: actor.id,
        confirmedAt: now,
      })
      .onConflictDoUpdate({
        target: [drillArrival.drillId, drillArrival.studentId],
        set: { confirmedBy: actor.id, confirmedAt: now },
      });
  } else {
    await db
      .update(drillArrival)
      .set({ confirmedBy: null, confirmedAt: null })
      .where(and(eq(drillArrival.drillId, id), eq(drillArrival.studentId, input.studentId)));
  }

  await finishIfComplete(row);
  await classChanged(actor.schoolId, student.classId, 'alert');
  return { ok: true };
});
