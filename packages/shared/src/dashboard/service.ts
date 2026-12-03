import type { DrillSnapshot } from '../drills/report';
import { median } from '../drills/report';
import { manilaDateKey } from '../format';
import type { Role } from '../permissions';
import type { DashboardDrill, GradeCounts, TrendPoint } from './schema';

const DAY_MS = 24 * 60 * 60 * 1000;
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;

/** At most this many school days in the attendance trend. */
export const TREND_DAYS = 10;
/** Never look further back than this many calendar days, today included. */
export const TREND_LOOKBACK_DAYS = 30;
export const DRILL_BARS = 6;

/** The Manila date `days` before `now`'s Manila date, as YYYY-MM-DD. */
export function manilaDaysAgo(now: Date, days: number): string {
  return manilaDateKey(now.getTime() - days * DAY_MS);
}

/** The oldest date the trend can include: query attendance from this date on. */
export function trendStart(now: Date): string {
  return manilaDaysAgo(now, TREND_LOOKBACK_DAYS - 1);
}

function isWeekday(key: string): boolean {
  const day = new Date(`${key}T00:00:00Z`).getUTCDay();
  return day !== 0 && day !== 6;
}

/**
 * The last 10 school days: Manila weekdays with at least one attendance mark, counting back from
 * today inclusive, never past 30 calendar days. Oldest first; fewer when fewer exist.
 */
export function schoolDaysWindow(markedDates: Iterable<string>, now: Date): string[] {
  const marked = new Set(markedDates);
  const days: string[] = [];
  for (let back = 0; back < TREND_LOOKBACK_DAYS && days.length < TREND_DAYS; back++) {
    const key = manilaDaysAgo(now, back);
    if (isWeekday(key) && marked.has(key)) days.push(key);
  }
  return days.reverse();
}

/** present ÷ (present + absent) as a whole percent; null when nobody was marked. */
export function attendanceRate(present: number, absent: number): number | null {
  const marked = present + absent;
  return marked === 0 ? null : Math.round((present / marked) * 100);
}

/** Attendance marks per day and status, as the API counts them. */
export type MarkCount = { date: string; status: 'present' | 'absent'; count: number };

export function trendPoints(rows: MarkCount[], now: Date): TrendPoint[] {
  const byDay = new Map<string, { present: number; absent: number }>();
  for (const row of rows) {
    if (row.count <= 0) continue;
    const day = byDay.get(row.date) ?? { present: 0, absent: 0 };
    day[row.status] += row.count;
    byDay.set(row.date, day);
  }
  return schoolDaysWindow(byDay.keys(), now).map((date) => {
    const day = byDay.get(date)!;
    return {
      date,
      rate: attendanceRate(day.present, day.absent),
      marked: day.present + day.absent,
    };
  });
}

/** Per grade, in grade order; grades with no students are left out. */
export function gradeBreakdown(
  classes: { grade: number; students: number; present: number; absent: number; unmarked: number }[],
): GradeCounts[] {
  const byGrade = new Map<number, GradeCounts & { students: number }>();
  for (const item of classes) {
    const row = byGrade.get(item.grade) ?? {
      grade: item.grade,
      students: 0,
      present: 0,
      absent: 0,
      unmarked: 0,
    };
    row.students += item.students;
    row.present += item.present;
    row.absent += item.absent;
    row.unmarked += item.unmarked;
    byGrade.set(item.grade, row);
  }
  return [...byGrade.values()]
    .filter((row) => row.students > 0)
    .sort((a, b) => a.grade - b.grade)
    .map(({ grade, present, absent, unmarked }) => ({ grade, present, absent, unmarked }));
}

export type DrillBar = {
  id: string;
  label: string;
  /** Minutes until everyone was accounted for; null when not everyone was, or no report. */
  minutes: number | null;
  /** Whole percent confirmed; null without a report. */
  percent: number | null;
  kind: 'all' | 'not_all' | 'no_report';
  caption: string;
};

export function drillMinutes(ms: number): number {
  return Math.max(1, Math.round(ms / 60_000));
}

/** The last 6 ended drills, newest first, as bars. */
export function drillBars(drills: DashboardDrill[]): DrillBar[] {
  return [...drills]
    .sort((a, b) => new Date(b.endedAt).getTime() - new Date(a.endedAt).getTime())
    .slice(0, DRILL_BARS)
    .map((item) => {
      const label = item.scope === 'school' ? 'Whole school' : (item.className ?? 'Class drill');
      if (item.expected === null || item.confirmed === null) {
        return {
          id: item.id,
          label,
          minutes: null,
          percent: null,
          kind: 'no_report' as const,
          caption: 'Report not ready',
        };
      }
      const percent = item.expected === 0 ? 0 : Math.round((item.confirmed / item.expected) * 100);
      if (item.allAccountedMs === null) {
        return {
          id: item.id,
          label,
          minutes: null,
          percent,
          kind: 'not_all' as const,
          caption: 'Not all accounted',
        };
      }
      const minutes = drillMinutes(item.allAccountedMs);
      return {
        id: item.id,
        label,
        minutes,
        percent,
        kind: 'all' as const,
        caption: `${minutes} min`,
      };
    });
}

/** One drill's numbers from its frozen snapshot: the whole drill, or one class within it. */
export function drillOutcome(snapshot: DrillSnapshot, classId: string | null = null) {
  const start = new Date(snapshot.startedAt).getTime();
  const expected = snapshot.students.filter(
    (student) => !student.absent && (classId === null || student.classId === classId),
  );
  const ms = (at: Date | null) => (at ? Math.max(0, new Date(at).getTime() - start) : null);
  const arrivals = expected
    .map((student) => ms(student.tappedAt ?? student.confirmedAt))
    .filter((value): value is number => value !== null);
  const confirmations = expected
    .map((student) => ms(student.confirmedAt))
    .filter((value): value is number => value !== null)
    .sort((a, b) => a - b);
  const confirmed = confirmations.length;
  const everyone = expected.length > 0 && confirmed === expected.length;
  return {
    expected: expected.length,
    confirmed,
    allAccountedMs: everyone ? (confirmations.at(-1) ?? null) : null,
    medianArrivalMs: median(arrivals),
  };
}

/** The Manila calendar month containing `now`, as UTC instants [start, end). */
export function manilaMonthRange(now: Date): { start: Date; end: Date } {
  const local = new Date(now.getTime() + MANILA_OFFSET_MS);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  return {
    start: new Date(Date.UTC(year, month, 1) - MANILA_OFFSET_MS),
    end: new Date(Date.UTC(year, month + 1, 1) - MANILA_OFFSET_MS),
  };
}

/** This month's alerts, with false alarms counted on their own. */
export function monthAlertCounts(
  alerts: { startedAt: Date | string; state: 'active' | 'ended' | 'cancelled' }[],
  now: Date,
) {
  const { start, end } = manilaMonthRange(now);
  const inMonth = alerts.filter((item) => {
    const at = new Date(item.startedAt).getTime();
    return at >= start.getTime() && at < end.getTime();
  });
  return {
    thisMonth: inMonth.length,
    cancelledThisMonth: inMonth.filter((item) => item.state === 'cancelled').length,
  };
}

export type HomeCard =
  | 'summary'
  | 'drill'
  | 'all_clear'
  | 'no_classes'
  | 'today'
  | 'trend'
  | 'classes'
  | 'drills'
  | 'alerts'
  | 'requests'
  | 'counts'
  | 'attention'
  | 'last_drill'
  | 'no_class'
  | 'school'
  | 'my_status'
  | 'announcement'
  | 'hotlines'
  | 'go_to'
  | 'contact'
  | 'school_link'
  | 'messages'
  | 'report_hazard'
  | 'hazards';

export type HomeState = {
  alertActive: boolean;
  drillRunning: boolean;
  /** Teacher: has an advisory class. */
  hasClass?: boolean;
  /** Admin: the school has at least one class. */
  hasClasses?: boolean;
  pendingRequests?: number;
  /** Admin: open hazard reports (new + seen). */
  pendingHazards?: number;
};

/**
 * Which Home cards show, in order. During an active alert every role gets today's summary and
 * nothing else; a running drill puts its card first.
 */
export function homeCards(role: Role, state: HomeState): HomeCard[] {
  if (state.alertActive) return ['summary'];
  const cards: HomeCard[] = state.drillRunning ? ['drill', 'all_clear'] : ['all_clear'];
  if (role !== 'student') cards.push('messages');
  if (role === 'admin') {
    if (!state.hasClasses) return [...cards, 'no_classes'];
    cards.push('today', 'trend', 'classes', 'drills', 'alerts');
    if ((state.pendingHazards ?? 0) > 0) cards.push('hazards');
    if ((state.pendingRequests ?? 0) > 0) cards.push('requests');
    return [...cards, 'counts', 'school_link'];
  }
  if (role === 'teacher') {
    if (!state.hasClass) return [...cards, 'no_class', 'school'];
    return [...cards, 'today', 'trend', 'attention', 'last_drill', 'school'];
  }
  return [
    ...cards,
    'my_status',
    'announcement',
    'hotlines',
    'report_hazard',
    'go_to',
    'contact',
    'school_link',
  ];
}

/** Teacher's NEEDS ATTENTION rows: absent today or alerts off, reasons joined. */
export function attentionRows(
  students: {
    id: string;
    firstName: string;
    lastName: string;
    attendance: 'present' | 'absent' | null;
    alertsOff: boolean;
  }[],
): { id: string; name: string; reason: string }[] {
  return students
    .map((student) => {
      const reasons = [
        student.attendance === 'absent' ? 'Absent today' : null,
        student.alertsOff ? 'Alerts off' : null,
      ].filter(Boolean);
      return {
        id: student.id,
        name: `${student.lastName}, ${student.firstName}`,
        reason: reasons.join(' · '),
      };
    })
    .filter((row) => row.reason);
}
