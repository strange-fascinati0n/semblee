import {
  canViewDrillReport,
  DrillSnapshot,
  drillOutcome,
  gradeBreakdown,
  manilaMonthRange,
  monthAlertCounts,
  trendPoints,
  trendStart,
  type AdminDashboard,
  type DashboardDrill,
  type MarkCount,
  type TeacherDashboard,
  type TodayCounts,
} from '@semblee/shared';
import { and, count, desc, eq, gte, inArray, isNotNull, isNull, lt } from 'drizzle-orm';
import { listClasses } from '@/features/summary/queries';
import { attendanceToday, listStudents, type StudentRow } from '@/features/status/queries';
import { db } from '@/server/db';
import {
  alert,
  attendance,
  device,
  drill,
  drillReport,
  pushDelivery,
  user,
} from '@/server/db/schema';

const CLOSED = ['complete', 'ended', 'interrupted'] as const;

function todayCounts(ids: string[], marks: Map<string, 'present' | 'absent'>): TodayCounts {
  let present = 0;
  let absent = 0;
  for (const id of ids) {
    const mark = marks.get(id);
    if (mark === 'present') present++;
    else if (mark === 'absent') absent++;
  }
  return { present, absent, unmarked: ids.length - present - absent, students: ids.length };
}

/** Marks per day and status for these students since the trend's oldest possible day. */
async function markCounts(ids: string[], now: Date): Promise<MarkCount[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ date: attendance.date, status: attendance.status, count: count() })
    .from(attendance)
    .where(and(inArray(attendance.studentId, ids), gte(attendance.date, trendStart(now))))
    .groupBy(attendance.date, attendance.status);
  return rows.map((row) => ({ date: row.date, status: row.status, count: Number(row.count) }));
}

/** Students with no phone that allows notifications, as in the roster. */
async function alertsOffIds(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const allowed = await db
    .selectDistinct({ userId: device.userId })
    .from(device)
    .where(and(inArray(device.userId, ids), eq(device.notificationsAllowed, true)));
  const on = new Set(allowed.map((row) => row.userId));
  return new Set(ids.filter((id) => !on.has(id)));
}

type ClosedDrill = typeof drill.$inferSelect;

/** Closed drills, newest first, with their frozen report when one exists. Never rebuilds one. */
async function closedDrills(schoolId: string, limit: number) {
  const rows = await db
    .select({ row: drill, snapshot: drillReport.snapshot })
    .from(drill)
    .leftJoin(drillReport, eq(drillReport.drillId, drill.id))
    .where(
      and(
        eq(drill.schoolId, schoolId),
        inArray(drill.state, [...CLOSED]),
        isNotNull(drill.endedAt),
      ),
    )
    .orderBy(desc(drill.endedAt))
    .limit(limit);
  return rows.map(({ row, snapshot }) => {
    const parsed = snapshot ? DrillSnapshot.safeParse(snapshot) : null;
    return { row, snapshot: parsed?.success ? parsed.data : null };
  });
}

function toDashboardDrill(
  row: ClosedDrill,
  snapshot: DrillSnapshot | null,
  className: string | null,
): DashboardDrill {
  const base = { id: row.id, scope: row.scope, className, endedAt: row.endedAt! };
  if (snapshot) {
    const outcome = drillOutcome(snapshot);
    return {
      ...base,
      expected: outcome.expected,
      confirmed: outcome.confirmed,
      allAccountedMs: outcome.allAccountedMs,
    };
  }
  // No frozen report: the drill's own counts can still say "not everyone", never the minutes.
  const short =
    row.expectedCount !== null &&
    row.confirmedCount !== null &&
    row.confirmedCount < row.expectedCount;
  return {
    ...base,
    expected: short ? row.expectedCount : null,
    confirmed: short ? row.confirmedCount : null,
    allAccountedMs: null,
  };
}

async function alertSummary(schoolId: string, now: Date): Promise<AdminDashboard['alerts']> {
  const { start, end } = manilaMonthRange(now);
  const [lastRows, monthRows] = await Promise.all([
    db
      .select()
      .from(alert)
      .where(eq(alert.schoolId, schoolId))
      .orderBy(desc(alert.startedAt))
      .limit(1),
    db
      .select({ startedAt: alert.startedAt, state: alert.state })
      .from(alert)
      .where(
        and(eq(alert.schoolId, schoolId), gte(alert.startedAt, start), lt(alert.startedAt, end)),
      ),
  ]);
  const last = lastRows[0];
  let delivery = { sent: 0, received: 0 };
  if (last) {
    // The same rule as the alert's own screen: sent rows, and rows a phone reported back.
    const [sent, received] = await Promise.all([
      db.select({ total: count() }).from(pushDelivery).where(eq(pushDelivery.refId, last.id)),
      db
        .select({ total: count() })
        .from(pushDelivery)
        .where(and(eq(pushDelivery.refId, last.id), isNotNull(pushDelivery.deviceReceivedAt))),
    ]);
    delivery = { sent: Number(sent[0]?.total ?? 0), received: Number(received[0]?.total ?? 0) };
  }
  return {
    last: last
      ? {
          id: last.id,
          type: last.type,
          severity: last.severity,
          state: last.state,
          startedAt: last.startedAt,
          ...delivery,
        }
      : null,
    ...monthAlertCounts(monthRows, now),
  };
}

async function teacherCount(schoolId: string): Promise<number> {
  const [row] = await db
    .select({ total: count() })
    .from(user)
    .where(and(eq(user.schoolId, schoolId), eq(user.role, 'teacher'), isNull(user.archivedAt)));
  return Number(row?.total ?? 0);
}

function membersOf(students: StudentRow[], classId: string) {
  return students.filter((student) => student.classId === classId).map((student) => student.id);
}

/** The whole school in counts: no student names. */
export async function buildAdminDashboard(
  schoolId: string,
  now = new Date(),
): Promise<AdminDashboard> {
  const [classes, students, teachers, alerts, drills] = await Promise.all([
    listClasses(schoolId),
    listStudents({ schoolId }),
    teacherCount(schoolId),
    alertSummary(schoolId, now),
    closedDrills(schoolId, 6),
  ]);
  const ids = students.map((student) => student.id);
  const [marks, marksByDay, off] = await Promise.all([
    attendanceToday(ids),
    markCounts(ids, now),
    alertsOffIds(ids),
  ]);

  const classRows = classes.map((item) => {
    const members = membersOf(students, item.id);
    const today = todayCounts(members, marks);
    return {
      id: item.id,
      name: item.name,
      grade: item.grade,
      adviserName: item.adviserName,
      students: members.length,
      present: today.present,
      absent: today.absent,
      unmarked: today.unmarked,
      alertsOff: members.filter((id) => off.has(id)).length,
    };
  });
  const names = new Map(classes.map((item) => [item.id, item.name]));

  return {
    role: 'admin',
    today: todayCounts(ids, marks),
    byGrade: gradeBreakdown(classRows),
    trend: trendPoints(marksByDay, now),
    classes: classRows.map((row) => ({
      id: row.id,
      name: row.name,
      adviserName: row.adviserName,
      students: row.students,
      present: row.present,
      absent: row.absent,
      unmarked: row.unmarked,
      alertsOff: row.alertsOff,
    })),
    drills: drills.map(({ row, snapshot }) =>
      toDashboardDrill(row, snapshot, row.classId ? (names.get(row.classId) ?? null) : null),
    ),
    alerts,
    counts: { teachers, classes: classes.length, students: ids.length },
  };
}

/** The adviser's own class, plus school totals. Names stay in the roster route. */
export async function buildTeacherDashboard(
  schoolId: string,
  classId: string | null,
  now = new Date(),
): Promise<TeacherDashboard> {
  const [classes, students] = await Promise.all([
    listClasses(schoolId),
    listStudents({ schoolId }),
  ]);
  const ids = students.map((student) => student.id);
  const marks = await attendanceToday(ids);
  const school = todayCounts(ids, marks);
  const own = classId ? classes.find((item) => item.id === classId) : undefined;
  if (!own)
    return {
      role: 'teacher',
      class: null,
      school: { present: school.present, students: school.students },
    };

  const members = membersOf(students, own.id);
  const [marksByDay, recent] = await Promise.all([
    markCounts(members, now),
    // A few more than one, since school drills and other classes' drills are mixed in.
    closedDrills(schoolId, 20),
  ]);
  const visible = recent.find(({ row }) =>
    canViewDrillReport({ role: 'teacher', classId: own.id }, row),
  );
  const lastDrill =
    visible?.snapshot && visible.row.endedAt
      ? {
          id: visible.row.id,
          endedAt: visible.row.endedAt,
          ...(({ expected, confirmed, medianArrivalMs }) => ({
            expected,
            confirmed,
            medianArrivalMs,
          }))(drillOutcome(visible.snapshot, own.id)),
        }
      : null;

  return {
    role: 'teacher',
    class: {
      id: own.id,
      name: own.name,
      today: todayCounts(members, marks),
      trend: trendPoints(marksByDay, now),
      lastDrill,
    },
    school: { present: school.present, students: school.students },
  };
}
