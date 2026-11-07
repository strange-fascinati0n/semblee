import { describe, expect, it } from 'vitest';
import { polygonBounds } from './geometry';
import { defaultPlan, type Room } from './schema';
import {
  alignRooms,
  distributeRooms,
  pasteClip,
  rotatePolygon,
  rotateWall,
  ROTATE_STEP,
} from './transform';

function room(id: string, x: number, y: number, width = 4, height = 4): Room {
  return {
    id,
    name: id,
    type: 'classroom',
    color: '#90A4AE',
    polygon: [
      { x, y },
      { x: x + width, y },
      { x: x + width, y: y + height },
      { x, y: y + height },
    ],
  };
}

const left = (item: Room) => polygonBounds(item.polygon).minX;
const top = (item: Room) => polygonBounds(item.polygon).minY;

describe('rotate', () => {
  it('keeps a room centered', () => {
    const square = room('a', 0, 0).polygon;
    const turned = rotatePolygon(square, 90);
    const b = polygonBounds(turned);
    expect(b).toMatchObject({ minX: 0, minY: 0, maxX: 4, maxY: 4 });
  });

  it('comes back after a full turn of steps', () => {
    let polygon = room('a', 3, 2).polygon;
    for (let i = 0; i < 360 / ROTATE_STEP; i++) polygon = rotatePolygon(polygon, ROTATE_STEP);
    expect(polygonBounds(polygon).minX).toBeCloseTo(3, 0);
  });

  it('turns a wall around its middle', () => {
    expect(rotateWall({ id: 'w', x1: 0, y1: 2, x2: 4, y2: 2 }, 90)).toMatchObject({
      x1: 2,
      y1: 0,
      x2: 2,
      y2: 4,
    });
  });
});

describe('alignRooms', () => {
  const rooms = [room('a', 0, 0), room('b', 10, 5), room('c', 20, 9)];

  it('lines up the chosen rooms and leaves the others', () => {
    const result = alignRooms(rooms, ['a', 'b'], 'left');
    expect(result.map(left)).toEqual([0, 0, 20]);
  });

  it('aligns to the outermost bottom edge', () => {
    const result = alignRooms(rooms, ['a', 'c'], 'bottom');
    expect(top(result[0]!)).toBe(9);
    expect(top(result[2]!)).toBe(9);
  });

  it('centers on the middle of the group', () => {
    const result = alignRooms(rooms, ['a', 'b'], 'center');
    expect(left(result[0]!)).toBe(5);
    expect(left(result[1]!)).toBe(5);
  });

  it('needs two rooms', () => {
    expect(alignRooms(rooms, ['a'], 'left')).toBe(rooms);
  });
});

describe('distributeRooms', () => {
  it('evens the gaps and keeps the outer rooms in place', () => {
    const rooms = [room('a', 0, 0), room('b', 6, 0), room('c', 20, 0)];
    const result = distributeRooms(rooms, ['a', 'b', 'c'], 'across');
    expect(result.map(left)).toEqual([0, 10, 20]);
  });

  it('works down the plan too', () => {
    const rooms = [room('a', 0, 0), room('b', 0, 12), room('c', 0, 20)];
    const result = distributeRooms(rooms, ['a', 'b', 'c'], 'down');
    expect(result.map(top)).toEqual([0, 10, 20]);
  });

  it('needs three rooms', () => {
    const rooms = [room('a', 0, 0), room('b', 6, 0)];
    expect(distributeRooms(rooms, ['a', 'b'], 'across')).toBe(rooms);
  });
});

describe('pasteClip', () => {
  const level = defaultPlan().buildings[0]!.levels[0]!;

  it('copies a room to a new id, shifted, without its home class', () => {
    const source = { ...room('a', 2, 2), homeClassId: '00000000-0000-4000-8000-000000000000' };
    const result = pasteClip(level, { list: 'rooms', item: source }, 'copy');
    expect(result.rooms[0]).toMatchObject({ id: 'copy', name: 'a' });
    expect(result.rooms[0]!.homeClassId).toBeUndefined();
    expect(left(result.rooms[0]!)).toBe(3);
  });

  it('moves both ends of a wall', () => {
    const item = { id: 'w', x1: 0, y1: 0, x2: 4, y2: 0 };
    const result = pasteClip(level, { list: 'walls', item }, 'copy');
    expect(result.walls[0]).toEqual({ id: 'copy', x1: 1, y1: 1, x2: 5, y2: 1 });
  });

  it('copies point items', () => {
    const item = { id: 'e', x: 5, y: 5 };
    const result = pasteClip(level, { list: 'exits', item }, 'copy');
    expect(result.exits[0]).toEqual({ id: 'copy', x: 6, y: 6 });
  });
});
