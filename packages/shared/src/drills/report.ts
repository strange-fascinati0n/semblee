import { z } from 'zod';
import type { Role } from '../permissions';
import type { FloorPlan } from '../plan/schema';

/**
 * The post-drill report. When a drill ends, its roster and arrivals are frozen into a snapshot,
 * so later class moves or attendance edits never change an old report. Who may read which
 * names is decided here, from the snapshot, per viewer.
 */

const date = z.coerce.date();

export const DrillSnapshot = z.object({
  version: z.literal(1),
  /** True when built after the fact for a drill that ended before reports existed. */
  rebuilt: z.boolean(),
  frozenAt: date,
  scope: z.enum(['school', 'class']),
  state: z.enum(['complete', 'ended', 'interrupted']),
  className: z.string().nullable(),
  startedAt: date,
  endedAt: date,
  endedAutomatically: z.boolean(),
  classes: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      /** Building and floor of the class's home room, e.g. "Main Building · 2F". */
      place: z.string().nullable(),
    }),
  ),
  students: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      classId: z.string(),
      absent: z.boolean(),
      /** The student's own "Reached safe zone" tap. */
      tappedAt: date.nullable(),
      confirmedAt: date.nullable(),
      lateSync: z.boolean(),
      hasPhone: z.boolean(),
    }),
  ),
  rooms: z.object({ cleared: z.number().int(), total: z.number().int() }),
});
export type DrillSnapshot = z.infer<typeof DrillSnapshot>;

const ms = z.number().nullable();
const counts = { expected: z.number(), reached: z.number(), confirmed: z.number() };

export const NotificationSummary = z.object({
  phones: z.number(),
  accepted: z.number(),
  delivered: z.number(),
  received: z.number(),
  opened: z.number(),
  medianReceiveMs: ms,
});
export type NotificationSummary = z.infer<typeof NotificationSummary>;

export const DrillReport = z.object({
  drill: z.object({
    id: z.string(),
    scope: z.enum(['school', 'class']),
    title: z.string(),
    state: z.enum(['complete', 'ended', 'interrupted']),
    startedAt: date,
    endedAt: date,
    endedAutomatically: z.boolean(),
    rebuilt: z.boolean(),
  }),
  headline: z.object({
    ...counts,
    durationMs: z.number(),
    firstArrivalMs: ms,
    medianArrivalMs: ms,
    slowestArrivalMs: ms,
    allAccountedMs: ms,
  }),
  /** Milliseconds after the start, sorted, one per student. */
  curve: z.object({ reached: z.array(z.number()), confirmed: z.array(z.number()) }),
  byClass: z.array(z.object({ id: z.string(), name: z.string(), ...counts, medianArrivalMs: ms })),
  byPlace: z.array(z.object({ place: z.string().nullable(), ...counts })),
  quality: z.object({
    sentLate: z.number(),
    confirmedWithoutTap: z.number(),
    tappedNotConfirmed: z.number(),
    noPhone: z.number(),
    absent: z.number(),
    roomsCleared: z.number(),
    roomsTotal: z.number(),
  }),
  notAccounted: z.object({
    people: z.array(z.object({ id: z.string(), name: z.string(), className: z.string() })),
    /** Unconfirmed students in classes this viewer may not see by name. */
    hiddenCount: z.number(),
  }),
  notifications: NotificationSummary,
});
export type DrillReport = z.infer<typeof DrillReport>;

export const DrillReportResponse = z.object({ report: DrillReport });

type Viewer = { role: Role; classId: string | null };

/** Admins see every drill's report; an adviser sees their own class's and school drills. */
export function canViewDrillReport(
  viewer: Viewer,
  drill: { scope: 'school' | 'class'; classId: string | null },
): boolean {
  if (viewer.role === 'admin') return true;
  if (viewer.role !== 'teacher') return false;
  return drill.scope === 'school' || (drill.classId !== null && drill.classId === viewer.classId);
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

type Student = DrillSnapshot['students'][number];

/** The first sign a student was there: their own tap, or the adviser's check if they had none. */
function arrivalMs(student: Student, start: number): number | null {
  const at = student.tappedAt ?? student.confirmedAt;
  return at ? Math.max(0, at.getTime() - start) : null;
}

function tally(students: Student[]) {
  return {
    expected: students.length,
    reached: students.filter((student) => student.tappedAt || student.confirmedAt).length,
    confirmed: students.filter((student) => student.confirmedAt).length,
  };
}

export function buildDrillReport(
  id: string,
  snapshot: DrillSnapshot,
  viewer: Viewer,
  notifications: NotificationSummary,
): DrillReport {
  const start = snapshot.startedAt.getTime();
  const expected = snapshot.students.filter((student) => !student.absent);
  const arrivals = expected
    .map((student) => arrivalMs(student, start))
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b);
  const confirmations = expected
    .filter((student) => student.confirmedAt)
    .map((student) => Math.max(0, student.confirmedAt!.getTime() - start))
    .sort((a, b) => a - b);
  const totals = tally(expected);
  const everyone = totals.expected > 0 && totals.confirmed === totals.expected;

  const classById = new Map(snapshot.classes.map((item) => [item.id, item]));
  const byClass = snapshot.classes
    .map((item) => {
      const members = expected.filter((student) => student.classId === item.id);
      const times = members
        .map((student) => arrivalMs(student, start))
        .filter((value): value is number => value !== null);
      return { id: item.id, name: item.name, ...tally(members), medianArrivalMs: median(times) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const places = [...new Set(snapshot.classes.map((item) => item.place))];
  const byPlace = places
    .map((place) => ({
      place,
      ...tally(expected.filter((student) => classById.get(student.classId)?.place === place)),
    }))
    .sort((a, b) =>
      a.place === null ? 1 : b.place === null ? -1 : a.place.localeCompare(b.place),
    );

  const missing = expected.filter((student) => !student.confirmedAt);
  const visible = (student: Student) =>
    viewer.role === 'admin' || student.classId === viewer.classId;

  return {
    drill: {
      id,
      scope: snapshot.scope,
      title: snapshot.scope === 'school' ? 'Whole school' : (snapshot.className ?? 'Class drill'),
      state: snapshot.state,
      startedAt: snapshot.startedAt,
      endedAt: snapshot.endedAt,
      endedAutomatically: snapshot.endedAutomatically,
      rebuilt: snapshot.rebuilt,
    },
    headline: {
      ...totals,
      durationMs: Math.max(0, snapshot.endedAt.getTime() - start),
      firstArrivalMs: arrivals[0] ?? null,
      medianArrivalMs: median(arrivals),
      slowestArrivalMs: arrivals.at(-1) ?? null,
      allAccountedMs: everyone ? (confirmations.at(-1) ?? null) : null,
    },
    curve: { reached: arrivals, confirmed: confirmations },
    byClass,
    byPlace,
    quality: {
      sentLate: expected.filter((student) => student.lateSync).length,
      confirmedWithoutTap: expected.filter((student) => student.confirmedAt && !student.tappedAt)
        .length,
      tappedNotConfirmed: expected.filter((student) => student.tappedAt && !student.confirmedAt)
        .length,
      noPhone: expected.filter((student) => !student.hasPhone).length,
      absent: snapshot.students.length - expected.length,
      roomsCleared: snapshot.rooms.cleared,
      roomsTotal: snapshot.rooms.total,
    },
    notAccounted: {
      people: missing
        .filter(visible)
        .map((student) => ({
          id: student.id,
          name: student.name,
          className: classById.get(student.classId)?.name ?? '',
        }))
        .sort((a, b) => a.className.localeCompare(b.className) || a.name.localeCompare(b.name)),
      hiddenCount: missing.filter((student) => !visible(student)).length,
    },
    notifications,
  };
}

type PushRow = {
  ticketStatus: string | null;
  receiptStatus: string | null;
  sentAt: Date;
  deviceReceivedAt: Date | null;
  openedAt: Date | null;
};

/**
 * What phones and Expo reported back about the drill's start notification. It counts reports,
 * not proof: a phone that received it with the app fully closed may never report back.
 */
export function summarizePush(rows: PushRow[]): NotificationSummary {
  const receiveTimes = rows
    .filter((row) => row.deviceReceivedAt)
    .map((row) => Math.max(0, row.deviceReceivedAt!.getTime() - row.sentAt.getTime()));
  return {
    phones: rows.length,
    accepted: rows.filter((row) => row.ticketStatus === 'ok').length,
    delivered: rows.filter((row) => row.receiptStatus === 'ok').length,
    received: receiveTimes.length,
    opened: rows.filter((row) => row.openedAt).length,
    medianReceiveMs: median(receiveTimes),
  };
}

/** Text for anyone who can't read the chart, and for screen readers. */
export function describeCurve(report: DrillReport): string {
  const { expected, reached } = report.headline;
  if (expected === 0) return 'Nobody was expected in this drill.';
  if (report.curve.reached.length === 0) return 'Nobody reported arriving.';
  const half = report.curve.reached[Math.ceil(expected / 2) - 1];
  const minute = (value: number) => Math.round(value / 60_000);
  const halfText =
    half === undefined
      ? 'Fewer than half arrived.'
      : half < 60_000
        ? 'Half had arrived in the first minute.'
        : `Half had arrived by minute ${minute(half)}.`;
  const last = report.curve.reached.at(-1)!;
  const lastText =
    last < 60_000
      ? 'The last arrival was in the first minute.'
      : `The last arrival was at minute ${minute(last)}.`;
  return `${reached} of ${expected} arrived. ${halfText} ${lastText}`;
}

/** Rooms an adviser can mark cleared: not hallways, stairs or outdoor areas. */
export function isClearableRoom(type: string): boolean {
  return !['hallway', 'stairs', 'outdoor'].includes(type);
}

const squash = (text: string) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Whether one part of a room name names this class. "12 - Boumann" names 12-Bouman: a
 * couple of extra letters are allowed for spelling slips, and the section alone also counts.
 */
function namesClass(part: string, className: string): boolean {
  const room = squash(part);
  const full = squash(className);
  const section = squash(className.slice(className.indexOf('-') + 1));
  if (!room || !full) return false;
  if (room === full || room === section) return true;
  return room.startsWith(full) && room.length - full.length <= 2;
}

/**
 * "Main Building · 2F" for a class's home room. A room the editor marks as the home room wins;
 * otherwise the one room named for the class. Shared rooms list classes with "/", as in
 * "12 - Boumann / 11 - Franklin".
 */
export function homePlace(
  plan: FloorPlan | null,
  item: { id: string; name: string; homeRoomId: string | null },
): string | null {
  const levels = (plan?.buildings ?? []).flatMap((building) =>
    building.levels.map((level) => ({ place: `${building.name} · ${level.name}`, level })),
  );
  const marked = levels.find(({ level }) =>
    level.rooms.some(
      (room) =>
        room.homeClassId === item.id || (item.homeRoomId !== null && room.id === item.homeRoomId),
    ),
  );
  if (marked) return marked.place;

  const named = levels.flatMap(({ place, level }) =>
    level.rooms
      .filter((room) => room.name.split('/').some((part) => namesClass(part, item.name)))
      .map(() => place),
  );
  return named.length === 1 ? named[0]! : null;
}
