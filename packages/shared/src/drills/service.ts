export type DrillScope = 'school' | 'class';
export type DrillState = 'active' | 'complete' | 'ended' | 'interrupted' | 'merged';
export type ArrivalState = 'waiting' | 'reached' | 'confirmed';

export type ActiveDrill = { id: string; scope: DrillScope; classId: string | null };

export type StartDecision =
  | { ok: true; mergeIds: string[] }
  | { ok: false; code: 'alert_active' | 'school_running' | 'class_running'; message: string };

/**
 * A real alert blocks every drill. Only one school drill runs at a time, and it takes in any
 * class drills already running. A class can't start its own while the school drill includes it.
 */
export function decideDrillStart(input: {
  alertActive: boolean;
  active: ActiveDrill[];
  scope: DrillScope;
  classId: string | null;
}): StartDecision {
  if (input.alertActive) {
    return {
      ok: false,
      code: 'alert_active',
      message: 'A real alert is active. Drills can’t start until it ends.',
    };
  }
  if (input.active.some((drill) => drill.scope === 'school')) {
    return { ok: false, code: 'school_running', message: 'A school drill is already running.' };
  }
  if (input.scope === 'school') {
    return { ok: true, mergeIds: input.active.map((drill) => drill.id) };
  }
  if (input.active.some((drill) => drill.classId === input.classId)) {
    return { ok: false, code: 'class_running', message: 'This class already has a drill running.' };
  }
  return { ok: true, mergeIds: [] };
}

export type DrillStudent = { id: string; absent: boolean };
/** `reached` is the student's own tap; an adviser's confirmation alone doesn't set it. */
export type DrillArrival = { studentId: string; reached: boolean; confirmed: boolean };
export type DrillProgress = { expected: number; reached: number; confirmed: number };

/** Students marked absent today were never in the building, so they aren't expected. */
export function drillProgress(students: DrillStudent[], arrivals: DrillArrival[]): DrillProgress {
  const expected = students.filter((student) => !student.absent);
  const ids = new Set(expected.map((student) => student.id));
  const counted = arrivals.filter((arrival) => ids.has(arrival.studentId));
  return {
    expected: expected.length,
    reached: counted.filter((arrival) => arrival.reached || arrival.confirmed).length,
    confirmed: counted.filter((arrival) => arrival.confirmed).length,
  };
}

/** Everyone expected has been confirmed in person. An empty drill never completes itself. */
export function isDrillComplete(progress: DrillProgress): boolean {
  return progress.expected > 0 && progress.confirmed >= progress.expected;
}

/** Whether the arrival came from the student's own tap rather than an adviser's check. */
export function selfReported(arrival: { studentId: string; reportedBy: string }): boolean {
  return arrival.reportedBy === arrival.studentId;
}

/**
 * An adviser can confirm a student who never tapped. Undoing that check sends the student
 * back to waiting, not to reached, because the student never reported arriving.
 */
export function arrivalState(
  arrival:
    { confirmedAt: Date | string | null; studentId: string; reportedBy: string } | null | undefined,
): ArrivalState {
  if (!arrival) return 'waiting';
  if (arrival.confirmedAt) return 'confirmed';
  return selfReported(arrival) ? 'reached' : 'waiting';
}

/** The time a student arrived, corrected for a phone clock that may be wrong or a late sync. */
export function arrivalTime(deviceTime: Date | undefined, serverNow: Date, startedAt: Date): Date {
  const time = deviceTime?.getTime() ?? serverNow.getTime();
  const latest = Math.min(time, serverNow.getTime());
  return new Date(Math.max(latest, startedAt.getTime()));
}

export function canEndDrill(
  actor: { id: string; role: 'student' | 'teacher' | 'admin' },
  drill: { startedBy: string | null },
): boolean {
  return actor.role === 'admin' || actor.id === drill.startedBy;
}

export const DRILL_STATE_LABELS: Record<DrillState, string> = {
  active: 'Running',
  complete: 'Everyone accounted for',
  ended: 'Ended early',
  interrupted: 'Stopped by a real alert',
  merged: 'Merged into a school drill',
};

export function formatDuration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  return minutes >= 60
    ? `${Math.floor(minutes / 60)} h ${minutes % 60} min`
    : `${minutes} min ${seconds % 60} s`;
}

/** A drill still running after this long was almost certainly left on by mistake. */
export const DRILL_MAX_MS = 2 * 60 * 60 * 1000;

/** When a forgotten drill should have ended, or null while it is still within the limit. */
export function staleDrillEnd(startedAt: Date, now: Date): Date | null {
  const limit = startedAt.getTime() + DRILL_MAX_MS;
  return now.getTime() >= limit ? new Date(limit) : null;
}
