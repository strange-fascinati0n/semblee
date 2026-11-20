import {
  addAlertCounts,
  addCalmCounts,
  classDisplayName,
  countAlertStatuses,
  countAttendance,
  type StatusChip,
  type Summary,
} from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { getActiveAlert } from '@/features/alerts/active';
import { toAlertView } from '@/features/alerts/queries';
import {
  attendanceToday,
  listStaffIds,
  listStudents,
  loadStatuses,
  type UserStatus,
} from '@/features/status/queries';
import { db } from '@/server/db';
import { schoolClass, user } from '@/server/db/schema';
import { notFound } from '@/server/http';

export async function listClasses(schoolId: string) {
  const rows = await db
    .select({ row: schoolClass, adviserName: user.displayName })
    .from(schoolClass)
    .leftJoin(user, eq(user.id, schoolClass.adviserId))
    .where(and(isNull(schoolClass.archivedAt), eq(schoolClass.schoolId, schoolId)))
    .orderBy(schoolClass.grade, schoolClass.section);
  return rows.map(({ row, adviserName }) => ({
    id: row.id,
    name: classDisplayName(row.grade, row.section),
    grade: row.grade,
    section: row.section,
    adviserId: row.adviserId,
    adviserName,
  }));
}

export async function buildSummary(schoolId: string): Promise<Summary> {
  const [alertRow, classes, students, staffIds] = await Promise.all([
    getActiveAlert(schoolId),
    listClasses(schoolId),
    listStudents({ schoolId }),
    listStaffIds(schoolId),
  ]);
  const attendanceMap = await attendanceToday(students.map((student) => student.id));
  const statuses: Map<string, UserStatus> = alertRow
    ? await loadStatuses(
        alertRow,
        [...students.map((student) => student.id), ...staffIds],
        attendanceMap,
      )
    : new Map();

  const items = classes.map((item) => {
    const members = students.filter((student) => student.classId === item.id);
    return {
      id: item.id,
      name: item.name,
      adviserName: item.adviserName,
      studentCount: members.length,
      alert: alertRow
        ? countAlertStatuses(members.map((member) => statuses.get(member.id)!.status))
        : null,
      calm: countAttendance(members.map((member) => attendanceMap.get(member.id) ?? null)),
    };
  });

  return {
    alert: alertRow ? await toAlertView(alertRow) : null,
    classes: items,
    total: {
      alert: alertRow ? addAlertCounts(items.map((item) => item.alert!)) : null,
      calm: addCalmCounts(items.map((item) => item.calm)),
    },
    staff: alertRow ? countAlertStatuses(staffIds.map((id) => statuses.get(id)!.status)) : null,
  };
}

/** Names and chips only: this is what every role may see for every class. */
export async function buildClassDetail(schoolId: string, classId: string) {
  const [alertRow, classes, students] = await Promise.all([
    getActiveAlert(schoolId),
    listClasses(schoolId),
    listStudents({ schoolId, classId }),
  ]);
  const found = classes.find((item) => item.id === classId);
  // An unknown class, or another school's, reveals nothing.
  if (!found) throw notFound();
  const attendanceMap = await attendanceToday(students.map((student) => student.id));
  const statuses = alertRow
    ? await loadStatuses(
        alertRow,
        students.map((student) => student.id),
        attendanceMap,
      )
    : null;
  return {
    id: classId,
    name: found.name,
    students: students.map((student) => ({
      id: student.id,
      name: `${student.lastName}, ${student.firstName}`,
      status: (statuses?.get(student.id)?.status ??
        attendanceMap.get(student.id) ??
        'unmarked') as StatusChip,
    })),
  };
}
