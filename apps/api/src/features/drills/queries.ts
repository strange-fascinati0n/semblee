import {
  arrivalState,
  canEndDrill,
  selfReported,
  staleDrillEnd,
  classDisplayName,
  drillProgress,
  isDrillComplete,
  type DrillView,
  type Role,
} from '@semblee/shared';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import { attendanceToday, listStudents } from '@/features/status/queries';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { drill, drillArrival, drillRoom, schoolClass, user } from '@/server/db/schema';
import { sendPush } from '@/server/push';

export type DrillRow = typeof drill.$inferSelect;
type Viewer = { id: string; role: Role; classId: string | null };

/**
 * Running drills. A drill left on past the time limit is ended here, the next time anyone
 * looks, and saved as ending at the limit: there is no long-running job to do it sooner.
 */
export async function getActiveDrills(): Promise<DrillRow[]> {
  const rows = await db.select().from(drill).where(eq(drill.state, 'active'));
  const now = new Date();
  const stale = rows.filter((row) => staleDrillEnd(row.startedAt, now));
  await Promise.all(stale.map((row) => endForgottenDrill(row, staleDrillEnd(row.startedAt, now)!)));
  return rows.filter((row) => !stale.includes(row));
}

async function endForgottenDrill(row: DrillRow, endedAt: Date) {
  const closed = await closeDrill(row, 'ended', { endedAt });
  if (!closed) return;
  await sendPush({
    kind: 'drill',
    refId: row.id,
    userIds: await recipients(row),
    channelId: 'general-v1',
    title: 'Drill ended',
    body: 'This was a drill. You may return.',
    data: { drillId: row.id },
  });
  await classChanged(row.classId, 'alert');
}

/** The running drill that includes this class, if any. */
export function drillForClass(drills: DrillRow[], classId: string | null): DrillRow | null {
  return (
    drills.find((item) => item.scope === 'school') ??
    drills.find((item) => classId !== null && item.classId === classId) ??
    null
  );
}

async function drillStudents(row: DrillRow) {
  const students = await listStudents(row.classId ?? undefined);
  const attendance = await attendanceToday(students.map((student) => student.id));
  return students.map((student) => ({
    ...student,
    absent: attendance.get(student.id) === 'absent',
  }));
}

function toCounted(arrival: typeof drillArrival.$inferSelect) {
  return {
    studentId: arrival.studentId,
    reached: selfReported(arrival),
    confirmed: Boolean(arrival.confirmedAt),
  };
}

async function className(classId: string | null) {
  if (!classId) return null;
  const [row] = await db.select().from(schoolClass).where(eq(schoolClass.id, classId));
  return row ? classDisplayName(row.grade, row.section) : null;
}

/** Counts for everyone; names only for the people this viewer may see. */
export async function toDrillView(row: DrillRow, viewer: Viewer): Promise<DrillView> {
  const [students, arrivals, rooms] = await Promise.all([
    drillStudents(row),
    db.select().from(drillArrival).where(eq(drillArrival.drillId, row.id)),
    db
      .select()
      .from(drillRoom)
      .where(and(eq(drillRoom.drillId, row.id), isNull(drillRoom.archivedAt))),
  ]);
  const byStudent = new Map(arrivals.map((arrival) => [arrival.studentId, arrival]));
  const counted = arrivals.map(toCounted);

  const classIds = [...new Set(students.map((student) => student.classId))];
  const classRows = classIds.length
    ? await db.select().from(schoolClass).where(inArray(schoolClass.id, classIds))
    : [];
  const classes = classRows
    .map((item) => ({
      id: item.id,
      name: classDisplayName(item.grade, item.section),
      ...drillProgress(
        students.filter((student) => student.classId === item.id),
        counted,
      ),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const visible = students.filter(
    (student) => !student.absent && (viewer.role === 'admin' || student.classId === viewer.classId),
  );

  return {
    id: row.id,
    scope: row.scope,
    className: await className(row.classId),
    state: row.state,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    canEnd: canEndDrill(viewer, row),
    progress: drillProgress(students, counted),
    classes,
    students: visible.map((student) => {
      const arrival = byStudent.get(student.id);
      return {
        id: student.id,
        name: `${student.firstName} ${student.lastName}`,
        classId: student.classId,
        state: arrivalState(arrival),
        reachedAt: arrival?.reachedAt ?? null,
        lateSync: arrival?.lateSync ?? false,
      };
    }),
    rooms: rooms.map((room) => ({ levelId: room.levelId, roomId: room.roomId })),
  };
}

export async function recipients(row: Pick<DrillRow, 'classId'>): Promise<string[]> {
  if (!row.classId) {
    const everyone = await db.select({ id: user.id }).from(user).where(isNull(user.archivedAt));
    return everyone.map((person) => person.id);
  }
  const students = await listStudents(row.classId);
  const [item] = await db
    .select({ adviserId: schoolClass.adviserId })
    .from(schoolClass)
    .where(eq(schoolClass.id, row.classId));
  return [...students.map((student) => student.id), ...(item?.adviserId ? [item.adviserId] : [])];
}

/** Stops a running drill and freezes its counts for history. */
export async function closeDrill(
  row: DrillRow,
  state: 'complete' | 'ended' | 'interrupted',
  changes: { endedBy?: string; interruptedByAlertId?: string; endedAt?: Date } = {},
) {
  const [students, arrivals] = await Promise.all([
    drillStudents(row),
    db.select().from(drillArrival).where(eq(drillArrival.drillId, row.id)),
  ]);
  const progress = drillProgress(students, arrivals.map(toCounted));
  const [closed] = await db
    .update(drill)
    .set({
      state,
      endedAt: new Date(),
      expectedCount: progress.expected,
      confirmedCount: progress.confirmed,
      ...changes,
    })
    .where(and(eq(drill.id, row.id), eq(drill.state, 'active')))
    .returning();
  return closed ?? null;
}

/** Ends the drill once every expected student has been confirmed in person. */
export async function finishIfComplete(row: DrillRow) {
  if (row.state !== 'active') return;
  const [students, arrivals] = await Promise.all([
    drillStudents(row),
    db.select().from(drillArrival).where(eq(drillArrival.drillId, row.id)),
  ]);
  const progress = drillProgress(students, arrivals.map(toCounted));
  if (!isDrillComplete(progress)) return;
  const closed = await closeDrill(row, 'complete');
  if (!closed) return;
  await sendPush({
    kind: 'drill',
    refId: row.id,
    userIds: await recipients(row),
    channelId: 'general-v1',
    title: 'Drill complete',
    body: 'Everyone is accounted for. This was a drill.',
    data: { drillId: row.id },
  });
}

/** A real alert takes over: every running drill stops at once. */
export async function interruptDrills(alertId: string) {
  const running = await getActiveDrills();
  await Promise.all(
    running.map((row) => closeDrill(row, 'interrupted', { interruptedByAlertId: alertId })),
  );
  if (running.length > 0) await classChanged(null, 'alert');
}
