import { classDisplayName, ringOutcomeText, type Roster, type StatusChip } from '@semblee/shared';
import { desc, eq, inArray } from 'drizzle-orm';
import { getActiveAlert } from '@/features/alerts/active';
import { attendanceToday, listStudents, loadStatuses } from '@/features/status/queries';
import { requireClassAccess } from '@/server/authz';
import { db } from '@/server/db';
import { device, ringCommand, schoolClass } from '@/server/db/schema';
import { notFound, route } from '@/server/http';

export const GET = route<{ classId: string }>(async (request, { classId }): Promise<Roster> => {
  const viewer = await requireClassAccess(request, 'roster.view', classId);
  const [found] = await db.select().from(schoolClass).where(eq(schoolClass.id, classId));
  if (!found) throw notFound();

  const [alert, students] = await Promise.all([
    getActiveAlert(viewer.schoolId),
    listStudents({ schoolId: viewer.schoolId, classId }),
  ]);
  const ids = students.map((student) => student.id);
  const attendance = await attendanceToday(ids);
  const statuses = alert ? await loadStatuses(alert, ids, attendance) : null;

  const [devices, rings] = ids.length
    ? await Promise.all([
        db.select().from(device).where(inArray(device.userId, ids)),
        db
          .selectDistinctOn([ringCommand.studentId])
          .from(ringCommand)
          .where(inArray(ringCommand.studentId, ids))
          .orderBy(ringCommand.studentId, desc(ringCommand.sentAt)),
      ])
    : [[], []];
  const now = new Date();

  return {
    classId,
    className: classDisplayName(found.grade, found.section),
    alertId: alert?.id ?? null,
    students: students.map((student) => {
      const status = statuses?.get(student.id);
      const ring = rings.find((item) => item.studentId === student.id);
      return {
        id: student.id,
        firstName: student.firstName,
        lastName: student.lastName,
        username: student.username,
        status: (status?.status ?? attendance.get(student.id) ?? 'unmarked') as StatusChip,
        note: status?.note ?? null,
        attendance: attendance.get(student.id) ?? null,
        ringText: ring ? ringOutcomeText(ring, now) : null,
        alertsOff: !devices.some((item) => item.userId === student.id && item.notificationsAllowed),
      };
    }),
  };
});
