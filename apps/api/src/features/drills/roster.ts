import { attendanceToday, listStudents } from '@/features/status/queries';
import type { drill } from '@/server/db/schema';

export type DrillRow = typeof drill.$inferSelect;

/** Everyone the drill covers, with today's absences; absent students aren't expected. */
export async function drillStudents(row: Pick<DrillRow, 'classId' | 'schoolId'>) {
  const students = await listStudents({ schoolId: row.schoolId, classId: row.classId });
  const attendance = await attendanceToday(students.map((student) => student.id));
  return students.map((student) => ({
    ...student,
    absent: attendance.get(student.id) === 'absent',
  }));
}
