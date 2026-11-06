import { describe, expect, it } from 'vitest';
import {
  addAlertCounts,
  canFlagMissing,
  canMarkFound,
  computeStatus,
  countAlertStatuses,
  countAttendance,
  isLateSync,
  isOverdue,
  matchesRosterFilter,
  matchesSummaryFilter,
  type StatusInput,
} from './status';

const start = new Date('2026-11-06T02:00:00Z');
const at = (seconds: number) => new Date(start.getTime() + seconds * 1000);
const base: StatusInput = {
  attendance: 'present',
  latestReport: null,
  openMissing: false,
  lastFoundAt: null,
  alertStartedAt: start,
  now: at(60),
  intervalMinutes: 5,
};

describe('computeStatus', () => {
  it('starts Unknown, then turns Overdue after one interval', () => {
    expect(computeStatus(base).status).toBe('unknown');
    expect(computeStatus({ ...base, now: at(299) }).status).toBe('unknown');
    expect(computeStatus({ ...base, now: at(301) }).status).toBe('overdue');
  });

  it('applies the interval boundary from the last report', () => {
    const latestReport = { status: 'safe', createdAt: at(100) } as const;
    expect(isOverdue({ ...base, latestReport, now: at(100 + 299) })).toBe(false);
    expect(isOverdue({ ...base, latestReport, now: at(100 + 300) })).toBe(false);
    expect(isOverdue({ ...base, latestReport, now: at(100 + 301) })).toBe(true);
  });

  it('never makes Needs Help overdue', () => {
    const latestReport = { status: 'needs_help', createdAt: at(1) } as const;
    expect(computeStatus({ ...base, latestReport, now: at(9999) }).status).toBe('needs_help');
  });

  it('keeps Missing when the student reports Safe', () => {
    const result = computeStatus({
      ...base,
      openMissing: true,
      latestReport: { status: 'safe', createdAt: at(30) },
    });
    expect(result.status).toBe('missing');
    expect(result.note).toContain('verify');
  });

  it('ranks Missing over Needs Help', () => {
    const latestReport = { status: 'needs_help', createdAt: at(1) } as const;
    expect(computeStatus({ ...base, openMissing: true, latestReport }).status).toBe('missing');
  });

  it('never makes an Absent student Overdue or Missing', () => {
    const absent = { ...base, attendance: 'absent' as const };
    expect(computeStatus({ ...absent, now: at(9999) }).status).toBe('absent');
    expect(computeStatus({ ...absent, openMissing: true }).status).toBe('absent');
  });

  it('shows an Absent student who taps Safe as Safe with a note', () => {
    expect(
      computeStatus({
        ...base,
        attendance: 'absent',
        latestReport: { status: 'safe', createdAt: at(30) },
      }),
    ).toEqual({ status: 'safe', note: 'marked absent' });
  });

  it('shows Found until a newer report', () => {
    const latestReport = { status: 'safe', createdAt: at(30) } as const;
    expect(computeStatus({ ...base, latestReport, lastFoundAt: at(30) }).status).toBe('found');
    expect(
      computeStatus({
        ...base,
        latestReport: { status: 'safe', createdAt: at(40) },
        lastFoundAt: at(30),
      }).status,
    ).toBe('safe');
  });

  it('lets the latest of Safe and Needs Help win', () => {
    expect(
      computeStatus({ ...base, latestReport: { status: 'safe', createdAt: at(50) } }).status,
    ).toBe('safe');
    expect(
      computeStatus({ ...base, latestReport: { status: 'needs_help', createdAt: at(51) } }).status,
    ).toBe('needs_help');
  });
});

describe('Missing and Found rules', () => {
  it('refuses to flag Absent or already Missing students', () => {
    expect(canFlagMissing('absent', false)).toBe(false);
    expect(canFlagMissing('present', true)).toBe(false);
    expect(canFlagMissing(null, false)).toBe(true);
  });

  it('needs an open flag and a note to mark Found', () => {
    expect(canMarkFound(true, 'At the clinic')).toBe(true);
    expect(canMarkFound(true, '   ')).toBe(false);
    expect(canMarkFound(false, 'At the clinic')).toBe(false);
  });
});

describe('isLateSync', () => {
  const serverTime = new Date('2026-11-06T02:10:00Z');

  it('flags queued reports and old device times', () => {
    expect(isLateSync({ queued: true, deviceTime: serverTime, serverTime })).toBe(true);
    expect(
      isLateSync({
        queued: false,
        deviceTime: new Date(serverTime.getTime() - 31_000),
        serverTime,
      }),
    ).toBe(true);
  });

  it('leaves live reports alone', () => {
    expect(
      isLateSync({ queued: false, deviceTime: new Date(serverTime.getTime() - 2_000), serverTime }),
    ).toBe(false);
  });
});

describe('summary counts', () => {
  it('counts each status and treats Found as Safe', () => {
    expect(
      countAlertStatuses(['safe', 'found', 'missing', 'overdue', 'absent', 'unknown']),
    ).toEqual({
      missing: 1,
      needs_help: 0,
      overdue: 1,
      safe: 2,
      unknown: 1,
      absent: 1,
    });
  });

  it('adds classes into a school total', () => {
    const total = addAlertCounts([
      countAlertStatuses(['safe', 'safe']),
      countAlertStatuses(['safe', 'missing']),
    ]);
    expect(total.safe).toBe(3);
    expect(total.missing).toBe(1);
  });

  it('counts attendance with Unmarked for no record', () => {
    expect(countAttendance(['present', 'absent', null])).toEqual({
      present: 1,
      absent: 1,
      unmarked: 1,
    });
  });

  it('filters class cards', () => {
    const counts = countAlertStatuses(['missing']);
    expect(matchesSummaryFilter('all', null)).toBe(true);
    expect(matchesSummaryFilter('has_missing', counts)).toBe(true);
    expect(matchesSummaryFilter('has_help', counts)).toBe(false);
    expect(matchesSummaryFilter('has_missing', null)).toBe(false);
  });

  it('filters roster rows', () => {
    expect(matchesRosterFilter('all', 'safe')).toBe(true);
    expect(matchesRosterFilter('missing', 'missing')).toBe(true);
    expect(matchesRosterFilter('missing', 'safe')).toBe(false);
  });
});
