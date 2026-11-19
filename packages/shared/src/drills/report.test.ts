import { describe, expect, it } from 'vitest';
import { can } from '../permissions';
import { parseFloorPlan, PLAN_SCHEMA_VERSION } from '../plan/schema';
import {
  buildDrillReport,
  canViewDrillReport,
  describeCurve,
  homePlace,
  median,
  summarizePush,
  type DrillSnapshot,
} from './report';

const start = new Date('2026-11-19T01:00:00Z');
const at = (minutes: number) => new Date(start.getTime() + minutes * 60_000);
const MIN = 60_000;

function student(
  id: string,
  classId: string,
  fields: Partial<DrillSnapshot['students'][number]> = {},
): DrillSnapshot['students'][number] {
  return {
    id,
    name: `Student ${id}`,
    classId,
    absent: false,
    tappedAt: null,
    confirmedAt: null,
    lateSync: false,
    hasPhone: true,
    ...fields,
  };
}

const snapshot: DrillSnapshot = {
  version: 1,
  rebuilt: false,
  frozenAt: at(20),
  scope: 'school',
  state: 'ended',
  className: null,
  startedAt: start,
  endedAt: at(20),
  endedAutomatically: false,
  classes: [
    { id: 'A', name: '12-A', place: 'Main Building · 2F' },
    { id: 'B', name: '12-B', place: null },
  ],
  students: [
    student('a1', 'A', { tappedAt: at(2), confirmedAt: at(4) }),
    student('a2', 'A', { tappedAt: at(6), lateSync: true }),
    student('a3', 'A', { absent: true }),
    student('b1', 'B', { confirmedAt: at(8), hasPhone: false }),
    student('b2', 'B'),
  ],
  rooms: { cleared: 3, total: 10 },
};

const noPush = summarizePush([]);
const admin = { role: 'admin' as const, classId: null };
const adviserA = { role: 'teacher' as const, classId: 'A' };

describe('buildDrillReport headline', () => {
  const report = buildDrillReport('d1', snapshot, admin, noPush);

  it('leaves absent students out of what is expected', () => {
    expect(report.headline).toMatchObject({ expected: 4, reached: 3, confirmed: 2 });
    expect(report.quality.absent).toBe(1);
  });

  it('times arrivals from the tap, or from the check when there was no tap', () => {
    expect(report.headline.firstArrivalMs).toBe(2 * MIN);
    expect(report.headline.medianArrivalMs).toBe(6 * MIN);
    expect(report.headline.slowestArrivalMs).toBe(8 * MIN);
    expect(report.headline.durationMs).toBe(20 * MIN);
  });

  it('has no all-accounted time unless everyone was confirmed', () => {
    expect(report.headline.allAccountedMs).toBeNull();
    const everyone = {
      ...snapshot,
      students: [
        student('a1', 'A', { tappedAt: at(1), confirmedAt: at(3) }),
        student('b1', 'B', { confirmedAt: at(9) }),
      ],
    };
    expect(buildDrillReport('d1', everyone, admin, noPush).headline.allAccountedMs).toBe(9 * MIN);
  });

  it('builds sorted curves for arrivals and confirmations', () => {
    expect(report.curve.reached).toEqual([2 * MIN, 6 * MIN, 8 * MIN]);
    expect(report.curve.confirmed).toEqual([4 * MIN, 8 * MIN]);
  });

  it('never puts an arrival before the start', () => {
    const early = { ...snapshot, students: [student('a1', 'A', { tappedAt: at(-3) })] };
    expect(buildDrillReport('d1', early, admin, noPush).curve.reached).toEqual([0]);
  });
});

describe('buildDrillReport breakdowns and data quality', () => {
  const report = buildDrillReport('d1', snapshot, admin, noPush);

  it('groups by class', () => {
    expect(report.byClass).toEqual([
      { id: 'A', name: '12-A', expected: 2, reached: 2, confirmed: 1, medianArrivalMs: 4 * MIN },
      { id: 'B', name: '12-B', expected: 2, reached: 1, confirmed: 1, medianArrivalMs: 8 * MIN },
    ]);
  });

  it('groups by home-room floor, with unset home rooms last', () => {
    expect(report.byPlace).toEqual([
      { place: 'Main Building · 2F', expected: 2, reached: 2, confirmed: 1 },
      { place: null, expected: 2, reached: 1, confirmed: 1 },
    ]);
  });

  it('counts data-quality problems', () => {
    expect(report.quality).toEqual({
      sentLate: 1,
      confirmedWithoutTap: 1,
      tappedNotConfirmed: 1,
      noPhone: 1,
      absent: 1,
      roomsCleared: 3,
      roomsTotal: 10,
    });
  });
});

describe('buildDrillReport names per role', () => {
  it('shows an admin every unconfirmed name', () => {
    const report = buildDrillReport('d1', snapshot, admin, noPush);
    expect(report.notAccounted.people.map((person) => person.id)).toEqual(['a2', 'b2']);
    expect(report.notAccounted.hiddenCount).toBe(0);
  });

  it('shows an adviser names from their own class only, and counts the rest', () => {
    const report = buildDrillReport('d1', snapshot, adviserA, noPush);
    expect(report.notAccounted.people.map((person) => person.id)).toEqual(['a2']);
    expect(report.notAccounted.hiddenCount).toBe(1);
    expect(report.byClass).toHaveLength(2);
  });
});

describe('canViewDrillReport', () => {
  it('lets admins see every drill and advisers their own class and school drills', () => {
    const school = { scope: 'school' as const, classId: null };
    const classA = { scope: 'class' as const, classId: 'A' };
    const classB = { scope: 'class' as const, classId: 'B' };
    expect(canViewDrillReport(admin, classB)).toBe(true);
    expect(canViewDrillReport(adviserA, school)).toBe(true);
    expect(canViewDrillReport(adviserA, classA)).toBe(true);
    expect(canViewDrillReport(adviserA, classB)).toBe(false);
    expect(canViewDrillReport({ role: 'student', classId: 'A' }, classA)).toBe(false);
  });

  it('matches the permission table', () => {
    expect(can({ id: 's', role: 'student', classId: 'A' }, 'drill.review')).toBe(false);
    expect(can({ id: 't', role: 'teacher', classId: 'A' }, 'drill.review')).toBe(true);
    expect(can({ id: 'x', role: 'admin', classId: null }, 'drill.review')).toBe(true);
  });
});

describe('summarizePush', () => {
  it('counts what Expo and phones reported back', () => {
    const sentAt = start;
    const summary = summarizePush([
      {
        sentAt,
        ticketStatus: 'ok',
        receiptStatus: 'ok',
        deviceReceivedAt: at(0.1),
        openedAt: at(1),
      },
      {
        sentAt,
        ticketStatus: 'ok',
        receiptStatus: 'ok',
        deviceReceivedAt: at(0.3),
        openedAt: null,
      },
      {
        sentAt,
        ticketStatus: 'DeviceNotRegistered',
        receiptStatus: null,
        deviceReceivedAt: null,
        openedAt: null,
      },
    ]);
    expect(summary).toEqual({
      phones: 3,
      accepted: 2,
      delivered: 2,
      received: 2,
      opened: 1,
      medianReceiveMs: 0.2 * MIN,
    });
  });
});

describe('median and describeCurve', () => {
  it('finds the middle value', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });

  it('describes the curve in words', () => {
    const report = buildDrillReport('d1', snapshot, admin, noPush);
    expect(describeCurve(report)).toBe(
      '3 of 4 arrived. Half had arrived by minute 6. The last arrival was at minute 8.',
    );
  });

  it('says "in the first minute" rather than rounding up', () => {
    const quick = {
      ...snapshot,
      students: [student('a1', 'A', { tappedAt: at(0.2), confirmedAt: at(0.5) })],
    };
    expect(describeCurve(buildDrillReport('d1', quick, admin, noPush))).toBe(
      '1 of 1 arrived. Half had arrived in the first minute. The last arrival was in the first minute.',
    );
  });
});

describe('homePlace', () => {
  const room = (id: string, name: string, homeClassId?: string) => ({
    id,
    name,
    type: 'classroom' as const,
    color: '#FFFFFF',
    polygon: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
    ],
    homeClassId,
  });
  const level = (id: string, name: string, rooms: ReturnType<typeof room>[]) =>
    parseFloorPlan({
      schemaVersion: PLAN_SCHEMA_VERSION,
      buildings: [{ id: 'b', name: 'Main Building', levels: [{ id, name, rooms }] }],
    }).buildings[0]!.levels[0]!;
  const plan = (...levels: ReturnType<typeof level>[]) =>
    parseFloorPlan({
      schemaVersion: PLAN_SCHEMA_VERSION,
      buildings: [{ id: 'b', name: 'Main Building', levels }],
    });
  const CLASS_ID = '11111111-1111-4111-8111-111111111111';
  const bouman = { id: CLASS_ID, name: '12-Bouman', homeRoomId: null };

  it('finds the room named like the class', () => {
    const map = plan(level('l2', '2F', [room('r1', '12 - Bouman')]));
    expect(homePlace(map, bouman)).toBe('Main Building · 2F');
    const bySection = plan(level('l3', '3F', [room('r1', 'Bouman')]));
    expect(homePlace(bySection, bouman)).toBe('Main Building · 3F');
  });

  it('reads rooms shared by two classes and small spelling slips', () => {
    const map = plan(
      level('l2', '2F', [room('r1', '12 - Boumann / 11 - Franklin')]),
      level('l3', '3F', [room('r2', '12 - Grahambell / 11 - Johnson')]),
    );
    expect(homePlace(map, bouman)).toBe('Main Building · 2F');
    const grahambell = { id: CLASS_ID, name: '12-Grahambell', homeRoomId: null };
    expect(homePlace(map, grahambell)).toBe('Main Building · 3F');
    const franklin = { id: CLASS_ID, name: '11-Franklin', homeRoomId: null };
    expect(homePlace(map, franklin)).toBe('Main Building · 2F');
  });

  it('does not match a different class that starts the same way', () => {
    const map = plan(level('l2', '2F', [room('r1', '12 - Boumanderson')]));
    expect(homePlace(map, bouman)).toBeNull();
  });

  it('prefers the home room marked in the editor', () => {
    const map = plan(
      level('l2', '2F', [room('r1', 'Bouman')]),
      level('l4', '4F', [room('r2', 'Physics Lab', CLASS_ID)]),
    );
    expect(homePlace(map, bouman)).toBe('Main Building · 4F');
  });

  it('gives up when no room, or more than one, has the name', () => {
    expect(homePlace(plan(level('l1', '1F', [room('r1', 'Library')])), bouman)).toBeNull();
    const twice = plan(level('l1', '1F', [room('r1', 'Bouman'), room('r2', '12-Bouman')]));
    expect(homePlace(twice, bouman)).toBeNull();
    expect(homePlace(null, bouman)).toBeNull();
  });
});
