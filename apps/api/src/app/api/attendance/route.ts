import { AttendanceInput, manilaDateKey } from '@semblee/shared';
import { attendanceToday, listStudents } from '@/features/status/queries';
import { requireStudent } from '@/features/status/target';
import { requireClassAccess } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { attendance } from '@/server/db/schema';
import { HttpError, readBody, route } from '@/server/http';

export const GET = route(async (request) => {
  const classId = new URL(request.url).searchParams.get('classId');
  if (!classId) throw new HttpError(400, 'no_class', 'Choose a class first.');
  const actor = await requireClassAccess(request, 'attendance.mark', classId);
  const students = await listStudents({ schoolId: actor.schoolId, classId });
  const statuses = await attendanceToday(students.map((student) => student.id));
  return {
    date: manilaDateKey(new Date()),
    students: students.map((student) => ({
      id: student.id,
      firstName: student.firstName,
      lastName: student.lastName,
      status: statuses.get(student.id) ?? null,
    })),
  };
});

export const POST = route(async (request) => {
  const input = await readBody(request, AttendanceInput);
  const { actor, student } = await requireStudent(request, input.studentId, 'attendance.mark');
  const values = {
    status: input.status,
    markedBy: actor.id,
    markedAt: new Date(),
  };
  await db
    .insert(attendance)
    .values({ ...values, studentId: input.studentId, date: manilaDateKey(new Date()) })
    .onConflictDoUpdate({ target: [attendance.studentId, attendance.date], set: values });
  await classChanged(actor.schoolId, student.classId);
  return { ok: true };
});
