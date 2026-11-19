import { describe, expect, it } from 'vitest';
import { can, type Actor } from '../permissions';
import {
  arrivalState,
  arrivalTime,
  canEndDrill,
  decideDrillStart,
  drillProgress,
  formatDuration,
  isDrillComplete,
  staleDrillEnd,
} from './service';

const classA = { id: 'd1', scope: 'class' as const, classId: 'a' };
const classB = { id: 'd2', scope: 'class' as const, classId: 'b' };
const school = { id: 'd3', scope: 'school' as const, classId: null };

describe('decideDrillStart', () => {
  const base = { alertActive: false, active: [], scope: 'class' as const, classId: 'a' };

  it('lets a class start when nothing is running', () => {
    expect(decideDrillStart(base)).toEqual({ ok: true, mergeIds: [] });
  });

  it('never starts during a real alert', () => {
    const result = decideDrillStart({ ...base, alertActive: true });
    expect(result).toMatchObject({ ok: false, code: 'alert_active' });
  });

  it('lets different classes drill at once', () => {
    expect(decideDrillStart({ ...base, active: [classB] })).toMatchObject({ ok: true });
  });

  it('refuses a second drill for the same class', () => {
    const result = decideDrillStart({ ...base, active: [classA] });
    expect(result).toMatchObject({ ok: false, code: 'class_running' });
  });

  it('merges running class drills into a school drill', () => {
    const result = decideDrillStart({
      ...base,
      scope: 'school',
      classId: null,
      active: [classA, classB],
    });
    expect(result).toEqual({ ok: true, mergeIds: ['d1', 'd2'] });
  });

  it('refuses any drill while a school drill runs', () => {
    expect(decideDrillStart({ ...base, active: [school] })).toMatchObject({
      ok: false,
      code: 'school_running',
    });
    expect(
      decideDrillStart({ ...base, scope: 'school', classId: null, active: [school] }),
    ).toMatchObject({ ok: false, code: 'school_running' });
  });
});

describe('drillProgress', () => {
  const students = [
    { id: 'a', absent: false },
    { id: 'b', absent: false },
    { id: 'c', absent: true },
  ];

  it('leaves absent students out of what is expected', () => {
    expect(drillProgress(students, []).expected).toBe(2);
  });

  it('counts reached and confirmed separately', () => {
    const progress = drillProgress(students, [
      { studentId: 'a', reached: true, confirmed: true },
      { studentId: 'b', reached: true, confirmed: false },
    ]);
    expect(progress).toEqual({ expected: 2, reached: 2, confirmed: 1 });
  });

  it('does not count an undone adviser check as reached', () => {
    const progress = drillProgress(students, [
      { studentId: 'a', reached: false, confirmed: false },
    ]);
    expect(progress).toEqual({ expected: 2, reached: 0, confirmed: 0 });
  });

  it('ignores an absent student who still tapped', () => {
    const progress = drillProgress(students, [{ studentId: 'c', reached: true, confirmed: true }]);
    expect(progress.reached).toBe(0);
  });
});

describe('isDrillComplete', () => {
  it('needs everyone confirmed, not just reached', () => {
    expect(isDrillComplete({ expected: 2, reached: 2, confirmed: 1 })).toBe(false);
    expect(isDrillComplete({ expected: 2, reached: 2, confirmed: 2 })).toBe(true);
  });

  it('does not complete with nobody expected', () => {
    expect(isDrillComplete({ expected: 0, reached: 0, confirmed: 0 })).toBe(false);
  });
});

describe('arrivalState', () => {
  it('moves from waiting to reached to confirmed', () => {
    const own = { studentId: 's', reportedBy: 's' };
    expect(arrivalState(null)).toBe('waiting');
    expect(arrivalState({ ...own, confirmedAt: null })).toBe('reached');
    expect(arrivalState({ ...own, confirmedAt: new Date() })).toBe('confirmed');
  });

  it('sends an adviser-only check back to waiting when undone', () => {
    const byAdviser = { studentId: 's', reportedBy: 't' };
    expect(arrivalState({ ...byAdviser, confirmedAt: new Date() })).toBe('confirmed');
    expect(arrivalState({ ...byAdviser, confirmedAt: null })).toBe('waiting');
  });
});

describe('arrivalTime', () => {
  const start = new Date('2026-11-07T01:00:00Z');
  const now = new Date('2026-11-07T01:10:00Z');

  it('keeps the phone time from an offline tap', () => {
    const tapped = new Date('2026-11-07T01:04:00Z');
    expect(arrivalTime(tapped, now, start)).toEqual(tapped);
  });

  it('never trusts a time from the future', () => {
    expect(arrivalTime(new Date('2026-11-07T02:00:00Z'), now, start)).toEqual(now);
  });

  it('never goes before the drill started', () => {
    expect(arrivalTime(new Date('2026-11-07T00:00:00Z'), now, start)).toEqual(start);
  });

  it('uses the server time when the phone sends none', () => {
    expect(arrivalTime(undefined, now, start)).toEqual(now);
  });
});

describe('canEndDrill', () => {
  it('allows the starter and any admin', () => {
    expect(canEndDrill({ id: 't1', role: 'teacher' }, { startedBy: 't1' })).toBe(true);
    expect(canEndDrill({ id: 'a1', role: 'admin' }, { startedBy: 't1' })).toBe(true);
  });

  it('refuses another adviser', () => {
    expect(canEndDrill({ id: 't2', role: 'teacher' }, { startedBy: 't1' })).toBe(false);
  });
});

describe('drill permissions', () => {
  const student: Actor = { id: 's', role: 'student' };
  const teacher: Actor = { id: 't', role: 'teacher', classId: 'a' };
  const admin: Actor = { id: 'x', role: 'admin' };
  const all = { kind: 'all' } as const;
  const own = { kind: 'class', classId: 'a' } as const;
  const other = { kind: 'class', classId: 'b' } as const;

  it('lets advisers start only their own class', () => {
    expect(can(teacher, 'drill.start', own)).toBe(true);
    expect(can(teacher, 'drill.start', other)).toBe(false);
    expect(can(teacher, 'drill.start', all)).toBe(false);
  });

  it('lets admins start any drill', () => {
    expect(can(admin, 'drill.start', all)).toBe(true);
    expect(can(admin, 'drill.start', own)).toBe(true);
  });

  it('keeps students out of running drills', () => {
    expect(can(student, 'drill.start', own)).toBe(false);
    expect(can(student, 'drill.confirm', own)).toBe(false);
    expect(can(student, 'drill.view')).toBe(false);
  });

  it('lets only students report for themselves', () => {
    expect(can(student, 'drill.report', { kind: 'own', userId: 's' })).toBe(true);
    expect(can(student, 'drill.report', { kind: 'own', userId: 'other' })).toBe(false);
    expect(can(teacher, 'drill.report', { kind: 'own', userId: 't' })).toBe(false);
  });

  it('limits advisers to confirming their own class', () => {
    expect(can(teacher, 'drill.confirm', own)).toBe(true);
    expect(can(teacher, 'drill.confirm', other)).toBe(false);
    expect(can(admin, 'drill.confirm', other)).toBe(true);
  });
});

describe('formatDuration', () => {
  it('reads as minutes and seconds', () => {
    expect(formatDuration(125_000)).toBe('2 min 5 s');
  });

  it('switches to hours', () => {
    expect(formatDuration(3_900_000)).toBe('1 h 5 min');
  });
});

describe('staleDrillEnd', () => {
  const start = new Date('2026-11-07T01:00:00Z');

  it('leaves a drill alone before 2 hours', () => {
    expect(staleDrillEnd(start, new Date('2026-11-07T02:59:59Z'))).toBeNull();
  });

  it('ends a forgotten drill at the 2-hour mark, not when it was noticed', () => {
    const end = staleDrillEnd(start, new Date('2026-11-18T13:00:00Z'));
    expect(end?.toISOString()).toBe('2026-11-07T03:00:00.000Z');
  });
});
