import { describe, expect, it } from 'vitest';
import { findRoute } from './route';
import { defaultPlan, type FloorPlan, type Room, type RoomType } from './schema';

function room(
  id: string,
  type: RoomType,
  x: number,
  y: number,
  width: number,
  height: number,
): Room {
  return {
    id,
    name: id,
    type,
    color: '#90A4AE',
    polygon: [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
    ],
  };
}

/** Two floors: rooms above a long hallway, stairs at the left end. */
function plan(): FloorPlan {
  const base = defaultPlan();
  const levels = base.buildings[0]!.levels;
  levels[0]!.rooms = [
    room('hall-1', 'hallway', 0, 8, 40, 2),
    room('stairs-1', 'stairs', 0, 10, 4, 6),
    room('a', 'classroom', 0, 0, 10, 8),
    room('b', 'classroom', 30, 0, 10, 8),
  ];
  levels[1]!.rooms = [
    room('hall-2', 'hallway', 0, 8, 40, 2),
    room('stairs-2', 'stairs', 0, 10, 4, 6),
    room('c', 'classroom', 30, 0, 10, 8),
  ];
  return base;
}

const first = (levelId = 'main-1f') => ({ levelId, x: 5, y: 4 });
const b = { levelId: 'main-1f', x: 35, y: 4 };

describe('findRoute', () => {
  it('goes along the hallway between rooms on one floor', () => {
    const route = findRoute(plan(), first(), b);
    expect(route.direct).toBe(false);
    expect(route.instruction).toBeNull();
    expect(route.legs).toHaveLength(1);
    const points = route.legs[0]!.points;
    expect(points[0]).toMatchObject({ x: 5, y: 4 });
    expect(points[points.length - 1]).toMatchObject({ x: 35, y: 4 });
    expect(Math.max(...points.map((point) => point.y))).toBeGreaterThan(7);
  });

  it('never cuts through a room it is not starting or ending in', () => {
    const route = findRoute(plan(), first(), b);
    const between = route.legs[0]!.points.slice(1, -1);
    expect(between.filter((point) => point.x > 11 && point.x < 29 && point.y < 6)).toEqual([]);
  });

  it('changes floor at stairs that line up', () => {
    const route = findRoute(plan(), { levelId: 'main-2f', x: 35, y: 4 }, b);
    expect(route.direct).toBe(false);
    expect(route.legs.map((leg) => leg.levelId)).toEqual(['main-2f', 'main-1f']);
    expect(route.instruction).toBe('Take the stairs down to 1F');
  });

  it('tells the student what to do on every floor of the way', () => {
    const three = plan();
    const levels = three.buildings[0]!.levels;
    levels[2]!.rooms = [
      room('hall-3', 'hallway', 0, 8, 40, 2),
      room('stairs-3', 'stairs', 0, 10, 4, 6),
      room('d', 'classroom', 30, 0, 10, 8),
    ];
    const route = findRoute(three, { levelId: 'main-3f', x: 35, y: 4 }, b);
    expect(route.direction).toBe('down');
    expect(route.legs.map((leg) => leg.note)).toEqual([
      'Follow the line to the stairs, then go down to 1F.',
      'Stay on the stairs and keep going down to 1F.',
      'Leave the stairs here and follow the line.',
    ]);
  });

  it('marks the stairs on every floor, including floors with no walking', () => {
    const three = plan();
    const levels = three.buildings[0]!.levels;
    levels[2]!.rooms = [
      room('hall-3', 'hallway', 0, 8, 40, 2),
      room('stairs-3', 'stairs', 0, 10, 4, 6),
      room('d', 'classroom', 30, 0, 10, 8),
    ];
    const route = findRoute(three, { levelId: 'main-3f', x: 35, y: 4 }, b);
    expect(route.legs.every((leg) => leg.stairs.length > 0)).toBe(true);
  });

  it('has no floor notes on a one-floor route', () => {
    const route = findRoute(plan(), first(), b);
    expect(route.legs[0]!.note).toBeNull();
    expect(route.direction).toBeNull();
  });

  it('says up when the target is higher', () => {
    const route = findRoute(plan(), b, { levelId: 'main-2f', x: 35, y: 4 });
    expect(route.instruction).toBe('Take the stairs up to 2F');
  });

  it('does not use stairs that do not line up', () => {
    const moved = plan();
    moved.buildings[0]!.levels[1]!.rooms[1] = room('stairs-2', 'stairs', 30, 10, 4, 6);
    const route = findRoute(moved, { levelId: 'main-2f', x: 35, y: 4 }, b);
    expect(route.direct).toBe(true);
  });

  it('never routes through an elevator', () => {
    const noStairs = plan();
    noStairs.buildings[0]!.levels[0]!.rooms.splice(1, 1);
    noStairs.buildings[0]!.levels[0]!.elevators = [{ id: 'e', x: 0, y: 10, width: 4, height: 6 }];
    noStairs.buildings[0]!.levels[1]!.elevators = [{ id: 'e2', x: 0, y: 10, width: 4, height: 6 }];
    const route = findRoute(noStairs, { levelId: 'main-2f', x: 35, y: 4 }, b);
    expect(route.direct).toBe(true);
  });

  it('falls back to a direct line when a hallway is broken', () => {
    const broken = plan();
    broken.buildings[0]!.levels[0]!.rooms[0] = room('hall-1', 'hallway', 0, 8, 12, 2);
    const route = findRoute(broken, first(), b);
    expect(route.direct).toBe(true);
    expect(route.legs[0]!.points).toHaveLength(2);
  });

  it('bridges a small gap between hallway pieces', () => {
    const gap = plan();
    gap.buildings[0]!.levels[0]!.rooms[0] = room('left', 'hallway', 0, 8, 19, 2);
    gap.buildings[0]!.levels[0]!.rooms.push(room('right', 'hallway', 20, 8, 20, 2));
    expect(findRoute(gap, first(), b).direct).toBe(false);
  });

  it('goes direct between buildings', () => {
    const route = findRoute(plan(), first(), { levelId: 'grounds-out', x: 1, y: 1 });
    expect(route.direct).toBe(true);
  });
});
