import { describe, expect, it } from 'vitest';
import type { DrillSnapshot } from '../drills/report';
import {
  attendanceRate,
  attentionRows,
  drillBars,
  drillOutcome,
  gradeBreakdown,
  homeCards,
  manilaMonthRange,
  monthAlertCounts,
  schoolDaysWindow,
  trendPoints,
  trendStart,
} from './service';
import type { DashboardDrill } from './schema';

// Wednesday 2026-11-25, 10:00 in Manila.
const now = new Date('2026-11-25T02:00:00Z');

describe('schoolDaysWindow', () => {
  it('skips weekends and weekdays with no marks, oldest first', () => {
    const marks = [
      '2026-11-25',
      '2026-11-24',
      '2026-11-22',
      '2026-11-21',
      '2026-11-20',
      '2026-11-18',
    ];
    // 22 and 21 are Sunday and Saturday; 19 has no marks.
    expect(schoolDaysWindow(marks, now)).toEqual([
      '2026-11-18',
      '2026-11-20',
      '2026-11-24',
      '2026-11-25',
    ]);
  });

  it('stops at 10 school days', () => {
    const marks = Array.from({ length: 30 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 10, 25 - i));
      return d.toISOString().slice(0, 10);
    });
    const window = schoolDaysWindow(marks, now);
    expect(window).toHaveLength(10);
    expect(window.at(-1)).toBe('2026-11-25');
    expect(window[0]).toBe('2026-11-12');
  });

  it('never looks back past 30 calendar days', () => {
    // 30 days back from Nov 25 inclusive starts Oct 27; Oct 26 is too old.
    expect(trendStart(now)).toBe('2026-10-27');
    expect(schoolDaysWindow(['2026-10-26', '2026-10-27'], now)).toEqual(['2026-10-27']);
  });

  it('uses the Manila day: 16:30 UTC is already the next day', () => {
    const late = new Date('2026-11-24T16:30:00Z');
    expect(schoolDaysWindow(['2026-11-25'], late)).toEqual(['2026-11-25']);
  });

  it('returns nothing when nothing was marked', () => {
    expect(schoolDaysWindow([], now)).toEqual([]);
  });
});

describe('attendanceRate', () => {
  it('is null with nobody marked, not 0%', () => {
    expect(attendanceRate(0, 0)).toBeNull();
  });

  it('rounds to a whole percent', () => {
    expect(attendanceRate(2, 1)).toBe(67);
    expect(attendanceRate(1, 2)).toBe(33);
    expect(attendanceRate(5, 0)).toBe(100);
  });
});

describe('trendPoints', () => {
  it('adds up marks per day inside the window', () => {
    const points = trendPoints(
      [
        { date: '2026-11-25', status: 'present', count: 9 },
        { date: '2026-11-25', status: 'absent', count: 1 },
        { date: '2026-11-22', status: 'present', count: 4 },
      ],
      now,
    );
    expect(points).toEqual([{ date: '2026-11-25', rate: 90, marked: 10 }]);
  });
});

describe('gradeBreakdown', () => {
  it('orders grades and leaves out grades with no students', () => {
    const rows = gradeBreakdown([
      { grade: 9, students: 2, present: 1, absent: 1, unmarked: 0 },
      { grade: 7, students: 3, present: 3, absent: 0, unmarked: 0 },
      { grade: 7, students: 2, present: 0, absent: 0, unmarked: 2 },
      { grade: 8, students: 0, present: 0, absent: 0, unmarked: 0 },
    ]);
    expect(rows).toEqual([
      { grade: 7, present: 3, absent: 0, unmarked: 2 },
      { grade: 9, present: 1, absent: 1, unmarked: 0 },
    ]);
  });
});

function drill(id: string, day: number, fields: Partial<DashboardDrill> = {}): DashboardDrill {
  return {
    id,
    scope: 'class',
    className: '7-Rizal',
    endedAt: new Date(Date.UTC(2026, 10, day, 3)),
    expected: 10,
    confirmed: 10,
    allAccountedMs: 150_000,
    ...fields,
  };
}

describe('drillBars', () => {
  it('keeps the 6 newest, newest first', () => {
    const bars = drillBars([1, 2, 3, 4, 5, 6, 7, 8].map((day) => drill(`d${day}`, day)));
    expect(bars.map((bar) => bar.id)).toEqual(['d8', 'd7', 'd6', 'd5', 'd4', 'd3']);
  });

  it('rounds minutes, at least 1', () => {
    expect(drillBars([drill('a', 1, { allAccountedMs: 150_000 })])[0]).toMatchObject({
      minutes: 3,
      kind: 'all',
      caption: '3 min',
      percent: 100,
    });
    expect(drillBars([drill('a', 1, { allAccountedMs: 10_000 })])[0]!.minutes).toBe(1);
  });

  it('says "Not all accounted" when not everyone was', () => {
    const [bar] = drillBars([drill('a', 1, { confirmed: 7, allAccountedMs: null })]);
    expect(bar).toMatchObject({
      minutes: null,
      percent: 70,
      kind: 'not_all',
      caption: 'Not all accounted',
    });
  });

  it('marks drills with no frozen report', () => {
    const [bar] = drillBars([
      drill('a', 1, { expected: null, confirmed: null, allAccountedMs: null }),
    ]);
    expect(bar).toMatchObject({ kind: 'no_report', caption: 'Report not ready', percent: null });
  });

  it('labels school drills', () => {
    expect(drillBars([drill('a', 1, { scope: 'school', className: null })])[0]!.label).toBe(
      'Whole school',
    );
  });
});

describe('drillOutcome', () => {
  const start = new Date('2026-11-19T01:00:00Z');
  const at = (min: number) => new Date(start.getTime() + min * 60_000);
  const student = (
    id: string,
    classId: string,
    f: Partial<DrillSnapshot['students'][number]> = {},
  ) => ({
    id,
    name: id,
    classId,
    absent: false,
    tappedAt: null,
    confirmedAt: null,
    lateSync: false,
    hasPhone: true,
    ...f,
  });
  const snapshot = {
    version: 1,
    rebuilt: false,
    frozenAt: at(30),
    scope: 'school',
    state: 'complete',
    className: null,
    startedAt: start,
    endedAt: at(30),
    endedAutomatically: false,
    classes: [],
    students: [
      student('a', 'c1', { tappedAt: at(2), confirmedAt: at(4) }),
      student('b', 'c1', { confirmedAt: at(6) }),
      student('c', 'c2', { tappedAt: at(1) }),
      student('d', 'c2', { absent: true }),
    ],
    rooms: { cleared: 0, total: 0 },
  } as DrillSnapshot;

  it('counts the whole drill, leaving absent students out', () => {
    expect(drillOutcome(snapshot)).toEqual({
      expected: 3,
      confirmed: 2,
      allAccountedMs: null,
      medianArrivalMs: 2 * 60_000,
    });
  });

  it('counts one class', () => {
    expect(drillOutcome(snapshot, 'c1')).toEqual({
      expected: 2,
      confirmed: 2,
      allAccountedMs: 6 * 60_000,
      medianArrivalMs: 4 * 60_000,
    });
  });
});

describe('manilaMonthRange and monthAlertCounts', () => {
  it('uses the Manila month boundary', () => {
    // Nov 30 16:30 UTC is Dec 1 in Manila.
    const range = manilaMonthRange(new Date('2026-11-30T16:30:00Z'));
    expect(range.start.toISOString()).toBe('2026-11-30T16:00:00.000Z');
    expect(range.end.toISOString()).toBe('2026-12-31T16:00:00.000Z');
  });

  it('counts this month and false alarms separately', () => {
    const counts = monthAlertCounts(
      [
        { startedAt: '2026-11-03T01:00:00Z', state: 'ended' },
        { startedAt: '2026-11-10T01:00:00Z', state: 'cancelled' },
        // Oct 31 20:00 Manila: last month.
        { startedAt: '2026-10-31T12:00:00Z', state: 'ended' },
        // Oct 31 16:30 UTC is Nov 1 in Manila: this month.
        { startedAt: '2026-10-31T16:30:00Z', state: 'cancelled' },
      ],
      now,
    );
    expect(counts).toEqual({ thisMonth: 3, cancelledThisMonth: 2 });
  });
});

describe('homeCards', () => {
  const calm = { alertActive: false, drillRunning: false };
  it('shows only the summary during an active alert, for every role', () => {
    for (const role of ['admin', 'teacher', 'student'] as const) {
      expect(
        homeCards(role, {
          ...calm,
          alertActive: true,
          drillRunning: true,
          hasClass: true,
          hasClasses: true,
        }),
      ).toEqual(['summary']);
    }
  });

  it('puts a running drill first', () => {
    for (const role of ['admin', 'teacher', 'student'] as const) {
      expect(
        homeCards(role, { ...calm, drillRunning: true, hasClass: true, hasClasses: true })[0],
      ).toBe('drill');
    }
  });

  it('admin: full dashboard; requests only when pending', () => {
    expect(homeCards('admin', { ...calm, hasClasses: true })).toEqual([
      'all_clear',
      'messages',
      'today',
      'trend',
      'classes',
      'drills',
      'alerts',
      'counts',
      'school_link',
    ]);
    expect(homeCards('admin', { ...calm, hasClasses: true, pendingRequests: 2 })).toContain(
      'requests',
    );
  });

  it('admin: hazards card only with open reports, before requests, and not during an alert', () => {
    expect(homeCards('admin', { ...calm, hasClasses: true, pendingHazards: 0 })).not.toContain(
      'hazards',
    );
    const cards = homeCards('admin', {
      ...calm,
      hasClasses: true,
      pendingHazards: 1,
      pendingRequests: 1,
    });
    expect(cards.indexOf('hazards')).toBeGreaterThan(-1);
    expect(cards.indexOf('hazards')).toBeLessThan(cards.indexOf('requests'));
    expect(
      homeCards('admin', { ...calm, alertActive: true, hasClasses: true, pendingHazards: 4 }),
    ).toEqual(['summary']);
  });

  it('student: report card after hotlines when calm, never during an alert', () => {
    const cards = homeCards('student', calm);
    expect(cards.indexOf('report_hazard')).toBe(cards.indexOf('hotlines') + 1);
    expect(homeCards('student', { ...calm, alertActive: true })).not.toContain('report_hazard');
  });

  it('admin with no classes gets the empty state', () => {
    expect(homeCards('admin', { ...calm, hasClasses: false })).toEqual([
      'all_clear',
      'messages',
      'no_classes',
    ]);
  });

  it('teacher with and without a class', () => {
    expect(homeCards('teacher', { ...calm, hasClass: true })).toEqual([
      'all_clear',
      'messages',
      'today',
      'trend',
      'attention',
      'last_drill',
      'school',
    ]);
    expect(homeCards('teacher', { ...calm, hasClass: false })).toEqual([
      'all_clear',
      'messages',
      'no_class',
      'school',
    ]);
  });

  it('student overview', () => {
    expect(homeCards('student', calm)).toEqual([
      'all_clear',
      'my_status',
      'announcement',
      'hotlines',
      'report_hazard',
      'go_to',
      'contact',
      'school_link',
    ]);
  });
});

describe('attentionRows', () => {
  it('lists absent or alerts-off students with reasons joined', () => {
    const rows = attentionRows([
      { id: '1', firstName: 'Ana', lastName: 'Cruz', attendance: 'absent', alertsOff: true },
      { id: '2', firstName: 'Ben', lastName: 'Dela', attendance: 'present', alertsOff: false },
      { id: '3', firstName: 'Cy', lastName: 'Eco', attendance: null, alertsOff: true },
    ]);
    expect(rows).toEqual([
      { id: '1', name: 'Cruz, Ana', reason: 'Absent today · Alerts off' },
      { id: '3', name: 'Eco, Cy', reason: 'Alerts off' },
    ]);
  });
});
