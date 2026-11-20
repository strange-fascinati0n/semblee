import {
  classDisplayName,
  DrillSnapshot,
  homePlace,
  isClearableRoom,
  selfReported,
} from '@semblee/shared';
import { and, eq, inArray, isNull, lt } from 'drizzle-orm';
import { getPublishedPlan } from '@/features/plan/queries';
import { db } from '@/server/db';
import {
  device,
  drillArrival,
  drillReport,
  drillRoom,
  pushDelivery,
  schoolClass,
} from '@/server/db/schema';
import { drillStudents, type DrillRow } from './roster';

type ClosedState = DrillSnapshot['state'];

async function buildSnapshot(row: DrillRow, rebuilt: boolean): Promise<DrillSnapshot | null> {
  if (row.state === 'active' || row.state === 'merged' || !row.endedAt) return null;
  const state: ClosedState = row.state;
  const [students, arrivals, cleared, published] = await Promise.all([
    drillStudents(row),
    db.select().from(drillArrival).where(eq(drillArrival.drillId, row.id)),
    db
      .select({ id: drillRoom.id })
      .from(drillRoom)
      .where(and(eq(drillRoom.drillId, row.id), isNull(drillRoom.archivedAt))),
    getPublishedPlan(row.schoolId),
  ]);
  const ids = students.map((student) => student.id);
  const classIds = [...new Set(students.map((student) => student.classId))];
  const [phones, classRows] = await Promise.all([
    ids.length
      ? db.selectDistinct({ userId: device.userId }).from(device).where(inArray(device.userId, ids))
      : [],
    classIds.length ? db.select().from(schoolClass).where(inArray(schoolClass.id, classIds)) : [],
  ]);
  const plan = published?.json ?? null;
  const withPhone = new Set(phones.map((phone) => phone.userId));
  const byStudent = new Map(arrivals.map((arrival) => [arrival.studentId, arrival]));
  const ownClass = classRows.find((item) => item.id === row.classId);

  return {
    version: 1,
    rebuilt,
    frozenAt: new Date(),
    scope: row.scope,
    state,
    className: ownClass ? classDisplayName(ownClass.grade, ownClass.section) : null,
    startedAt: row.startedAt,
    endedAt: row.endedAt,
    endedAutomatically: state === 'ended' && !row.endedBy,
    classes: classRows.map((item) => ({
      id: item.id,
      name: classDisplayName(item.grade, item.section),
      place: homePlace(plan, { ...item, name: classDisplayName(item.grade, item.section) }),
    })),
    students: students.map((student) => {
      const arrival = byStudent.get(student.id);
      const tapped = arrival && selfReported(arrival);
      return {
        id: student.id,
        name: `${student.firstName} ${student.lastName}`,
        classId: student.classId,
        absent: student.absent,
        tappedAt: tapped ? arrival.reachedAt : null,
        confirmedAt: arrival?.confirmedAt ?? null,
        lateSync: Boolean(tapped && arrival.lateSync),
        hasPhone: withPhone.has(student.id),
      };
    }),
    rooms: {
      cleared: cleared.length,
      total: (plan?.buildings ?? [])
        .flatMap((building) => building.levels)
        .flatMap((level) => level.rooms)
        .filter((room) => isClearableRoom(room.type)).length,
    },
  };
}

/**
 * Freezes the report when a drill ends. A failure here never stops the drill from ending:
 * the report is rebuilt from the records the first time someone opens it.
 */
export async function freezeDrillReport(row: DrillRow) {
  try {
    const snapshot = await buildSnapshot(row, false);
    if (snapshot) {
      await db.insert(drillReport).values({ drillId: row.id, snapshot }).onConflictDoNothing();
    }
  } catch {
    console.error('Could not freeze a drill report.');
  }
}

/** The frozen snapshot, or one rebuilt now for a drill that ended before reports existed. */
export async function getSnapshot(row: DrillRow): Promise<DrillSnapshot | null> {
  const [saved] = await db.select().from(drillReport).where(eq(drillReport.drillId, row.id));
  // Stored as JSON, so dates come back as text until parsed.
  const snapshot = saved ? DrillSnapshot.parse(saved.snapshot) : await buildSnapshot(row, true);
  if (!snapshot) return null;
  if (!saved) {
    await db.insert(drillReport).values({ drillId: row.id, snapshot }).onConflictDoNothing();
  }
  return fillMissingPlaces(snapshot, row.schoolId);
}

/**
 * A class with no home room when the drill ended gets one from today's plan, so naming or
 * marking the room later still fills in the floor breakdown. Known floors stay frozen.
 */
async function fillMissingPlaces(
  snapshot: DrillSnapshot,
  schoolId: string,
): Promise<DrillSnapshot> {
  if (snapshot.classes.every((item) => item.place !== null)) return snapshot;
  const plan = (await getPublishedPlan(schoolId))?.json ?? null;
  return {
    ...snapshot,
    classes: snapshot.classes.map((item) => ({
      ...item,
      place: item.place ?? homePlace(plan, { ...item, homeRoomId: null }),
    })),
  };
}

/** Only the start notification: the drill's later "ended" or "complete" pushes come after. */
export async function startPushRows(row: DrillRow) {
  if (!row.endedAt) return [];
  return db
    .select()
    .from(pushDelivery)
    .where(
      and(
        eq(pushDelivery.kind, 'drill'),
        eq(pushDelivery.refId, row.id),
        lt(pushDelivery.sentAt, row.endedAt),
      ),
    );
}
