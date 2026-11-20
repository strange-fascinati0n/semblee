import {
  computeStatus,
  isOverdue,
  manilaDateKey,
  type AttendanceStatus,
  type DisplayStatus,
  type ReportStatus,
} from '@semblee/shared';
import { and, desc, eq, inArray, isNull, ne } from 'drizzle-orm';
import { db } from '@/server/db';
import {
  alert as alertTable,
  attendance,
  missingFlag,
  schoolClass,
  setting,
  statusReport,
  studentProfile,
  user,
} from '@/server/db/schema';

export type AlertRow = typeof alertTable.$inferSelect;

export async function getCheckinInterval(schoolId: string): Promise<number> {
  const [row] = await db.select().from(setting).where(eq(setting.schoolId, schoolId));
  return row?.checkinIntervalMinutes ?? 5;
}

export type StudentRow = {
  id: string;
  classId: string;
  firstName: string;
  lastName: string;
  username: string;
};

/** A school's students, or one class's; the class must belong to the school. */
export async function listStudents(scope: {
  schoolId: string;
  classId?: string | null;
}): Promise<StudentRow[]> {
  const { schoolId, classId } = scope;
  const rows = await db
    .select({
      id: studentProfile.userId,
      classId: studentProfile.classId,
      firstName: studentProfile.firstName,
      lastName: studentProfile.lastName,
      username: user.username,
    })
    .from(studentProfile)
    .innerJoin(user, eq(user.id, studentProfile.userId))
    .innerJoin(schoolClass, eq(schoolClass.id, studentProfile.classId))
    .where(
      and(
        isNull(user.archivedAt),
        isNull(schoolClass.archivedAt),
        eq(schoolClass.schoolId, schoolId),
        classId ? eq(studentProfile.classId, classId) : undefined,
      ),
    )
    .orderBy(studentProfile.lastName, studentProfile.firstName);
  return rows.map((row) => ({ ...row, username: row.username ?? '' }));
}

export async function attendanceToday(studentIds: string[]) {
  const map = new Map<string, AttendanceStatus>();
  if (studentIds.length === 0) return map;
  const rows = await db
    .select({ studentId: attendance.studentId, status: attendance.status })
    .from(attendance)
    .where(
      and(
        eq(attendance.date, manilaDateKey(new Date())),
        inArray(attendance.studentId, studentIds),
      ),
    );
  for (const row of rows) map.set(row.studentId, row.status);
  return map;
}

export type UserStatus = { status: DisplayStatus; note: string | null };

/** Each person's status in an alert, computed from reports, flags and today's attendance. */
export async function loadStatuses(
  alert: AlertRow,
  userIds: string[],
  attendanceMap: Map<string, AttendanceStatus>,
): Promise<Map<string, UserStatus>> {
  const result = new Map<string, UserStatus>();
  if (userIds.length === 0) return result;

  const [intervalMinutes, reports, flags] = await Promise.all([
    getCheckinInterval(alert.schoolId),
    db
      .selectDistinctOn([statusReport.userId], {
        userId: statusReport.userId,
        status: statusReport.status,
        createdAt: statusReport.createdAt,
      })
      .from(statusReport)
      .where(and(eq(statusReport.alertId, alert.id), inArray(statusReport.userId, userIds)))
      .orderBy(statusReport.userId, desc(statusReport.createdAt)),
    db.select().from(missingFlag).where(eq(missingFlag.alertId, alert.id)),
  ]);

  const latest = new Map(reports.map((report) => [report.userId, report]));
  const now = new Date();
  for (const id of userIds) {
    const own = flags.filter((flag) => flag.studentId === id);
    const report = latest.get(id);
    const foundTimes = own.flatMap((flag) => (flag.foundAt ? [flag.foundAt.getTime()] : []));
    result.set(
      id,
      computeStatus({
        attendance: attendanceMap.get(id) ?? null,
        latestReport: report
          ? { status: report.status as ReportStatus, createdAt: report.createdAt }
          : null,
        openMissing: own.some((flag) => !flag.foundAt),
        lastFoundAt: foundTimes.length > 0 ? new Date(Math.max(...foundTimes)) : null,
        alertStartedAt: alert.startedAt,
        now,
        intervalMinutes,
      }),
    );
  }
  return result;
}

export async function listStaffIds(schoolId: string): Promise<string[]> {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(ne(user.role, 'student'), isNull(user.archivedAt), eq(user.schoolId, schoolId)));
  return rows.map((row) => row.id);
}

export async function listAdminIds(schoolId: string): Promise<string[]> {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(eq(user.role, 'admin'), isNull(user.archivedAt), eq(user.schoolId, schoolId)));
  return rows.map((row) => row.id);
}

/** Everyone active at one school: who an alert or a school drill reaches. */
export async function listUserIds(schoolId: string): Promise<string[]> {
  const rows = await db
    .select({ id: user.id })
    .from(user)
    .where(and(isNull(user.archivedAt), eq(user.schoolId, schoolId)));
  return rows.map((row) => row.id);
}

export async function classAdviserId(classId: string): Promise<string | null> {
  const [row] = await db
    .select({ adviserId: schoolClass.adviserId })
    .from(schoolClass)
    .where(eq(schoolClass.id, classId));
  return row?.adviserId ?? null;
}

export { isOverdue };
