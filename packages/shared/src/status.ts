export type ReportStatus = 'safe' | 'needs_help';
export type AttendanceStatus = 'present' | 'absent';

export const DISPLAY_STATUSES = [
  'missing',
  'needs_help',
  'overdue',
  'found',
  'safe',
  'unknown',
  'absent',
] as const;
export type DisplayStatus = (typeof DISPLAY_STATUSES)[number];

export type NoAlertStatus = AttendanceStatus | 'unmarked';

export const STATUS_LABELS: Record<DisplayStatus | NoAlertStatus, string> = {
  missing: 'MISSING',
  needs_help: 'NEEDS HELP',
  overdue: 'OVERDUE',
  found: 'FOUND',
  safe: 'SAFE',
  unknown: 'UNKNOWN',
  absent: 'ABSENT',
  present: 'PRESENT',
  unmarked: 'UNMARKED',
};

export type StatusInput = {
  attendance: AttendanceStatus | null;
  latestReport: { status: ReportStatus; createdAt: Date } | null;
  openMissing: boolean;
  /** When the most recent Missing flag was closed by a teacher or admin. */
  lastFoundAt: Date | null;
  alertStartedAt: Date;
  now: Date;
  intervalMinutes: number;
};

export type StatusResult = { status: DisplayStatus; note: string | null };

/** Same rule as the `v_overdue_students` view: strictly older than one interval. */
export function isOverdue(input: StatusInput): boolean {
  if (input.attendance === 'absent' || input.openMissing) return false;
  if (input.latestReport?.status === 'needs_help') return false;
  const since = input.latestReport?.createdAt ?? input.alertStartedAt;
  return input.now.getTime() - since.getTime() > input.intervalMinutes * 60_000;
}

/** Display priority: Missing > Needs Help > Overdue > Safe > Unknown; Absent stands alone. */
export function computeStatus(input: StatusInput): StatusResult {
  const { attendance, latestReport, openMissing, lastFoundAt } = input;

  if (attendance === 'absent') {
    if (latestReport?.status === 'safe') return { status: 'safe', note: 'marked absent' };
    if (latestReport?.status === 'needs_help') {
      return { status: 'needs_help', note: 'marked absent' };
    }
    return { status: 'absent', note: null };
  }

  if (openMissing) {
    const safeNote = latestReport?.status === 'safe' ? 'reports safe, please verify' : null;
    return { status: 'missing', note: safeNote };
  }
  if (latestReport?.status === 'needs_help') return { status: 'needs_help', note: null };
  if (isOverdue(input)) return { status: 'overdue', note: null };
  if (latestReport?.status === 'safe') {
    const found = lastFoundAt && lastFoundAt.getTime() >= latestReport.createdAt.getTime();
    return { status: found ? 'found' : 'safe', note: null };
  }
  return { status: 'unknown', note: null };
}

/** Absent students are never flagged Missing. */
export function canFlagMissing(attendance: AttendanceStatus | null, openMissing: boolean): boolean {
  return attendance !== 'absent' && !openMissing;
}

/** Only a teacher or admin ends a Missing flag, and only with a note. */
export function canMarkFound(openMissing: boolean, note: string): boolean {
  return openMissing && note.trim().length > 0;
}

const LATE_SYNC_MS = 30_000;

export function isLateSync(input: {
  queued: boolean;
  deviceTime: Date | null;
  serverTime: Date;
}): boolean {
  if (input.queued) return true;
  if (!input.deviceTime) return false;
  return input.serverTime.getTime() - input.deviceTime.getTime() > LATE_SYNC_MS;
}

/** Bar segments and count order; Found counts as accounted for alongside Safe. */
export const SUMMARY_ORDER = [
  'missing',
  'needs_help',
  'overdue',
  'safe',
  'unknown',
  'absent',
] as const;
export type SummaryKey = (typeof SUMMARY_ORDER)[number];
export type AlertCounts = Record<SummaryKey, number>;
export type CalmCounts = Record<NoAlertStatus, number>;

export function emptyAlertCounts(): AlertCounts {
  return { missing: 0, needs_help: 0, overdue: 0, safe: 0, unknown: 0, absent: 0 };
}

export function countAlertStatuses(statuses: DisplayStatus[]): AlertCounts {
  const counts = emptyAlertCounts();
  for (const status of statuses) counts[status === 'found' ? 'safe' : status] += 1;
  return counts;
}

export function countAttendance(values: (AttendanceStatus | null)[]): CalmCounts {
  const counts: CalmCounts = { present: 0, absent: 0, unmarked: 0 };
  for (const value of values) counts[value ?? 'unmarked'] += 1;
  return counts;
}

export function addAlertCounts(list: AlertCounts[]): AlertCounts {
  const total = emptyAlertCounts();
  for (const counts of list) {
    for (const key of SUMMARY_ORDER) total[key] += counts[key];
  }
  return total;
}

export function addCalmCounts(list: CalmCounts[]): CalmCounts {
  const total: CalmCounts = { present: 0, absent: 0, unmarked: 0 };
  for (const counts of list) {
    total.present += counts.present;
    total.absent += counts.absent;
    total.unmarked += counts.unmarked;
  }
  return total;
}

export type SummaryFilter = 'all' | 'has_missing' | 'has_help';

export function matchesSummaryFilter(filter: SummaryFilter, counts: AlertCounts | null): boolean {
  if (filter === 'all') return true;
  if (!counts) return false;
  return filter === 'has_missing' ? counts.missing > 0 : counts.needs_help > 0;
}

export type RosterFilter = 'all' | 'needs_help' | 'overdue' | 'missing' | 'unknown' | 'absent';

export function matchesRosterFilter(filter: RosterFilter, status: DisplayStatus): boolean {
  return filter === 'all' || filter === status;
}
