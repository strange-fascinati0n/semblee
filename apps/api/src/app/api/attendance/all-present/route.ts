import { AllPresentInput, manilaDateKey } from '@semblee/shared';
import { listStudents } from '@/features/status/queries';
import { requireClassAccess } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { attendance } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const POST = route(async (request) => {
  const { classId } = await readBody(request, AllPresentInput);
  const actor = await requireClassAccess(request, 'attendance.mark', classId);
  const students = await listStudents({ schoolId: actor.schoolId, classId });
  const now = new Date();
  const date = manilaDateKey(now);
  if (students.length > 0) {
    await db
      .insert(attendance)
      .values(
        students.map((student) => ({
          studentId: student.id,
          date,
          status: 'present' as const,
          markedBy: actor.id,
          markedAt: now,
        })),
      )
      .onConflictDoUpdate({
        target: [attendance.studentId, attendance.date],
        set: { status: 'present', markedBy: actor.id, markedAt: now },
      });
  }
  await classChanged(actor.schoolId, classId);
  return { ok: true };
});
