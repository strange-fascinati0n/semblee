import { polygonBounds, polygonCentroid } from './geometry';
import type {
  Door,
  Elevator,
  Exit,
  Level,
  PlanLabel,
  Point,
  Room,
  Stair,
  Wall,
  Window,
} from './schema';

export const ROTATE_STEP = 15;
export const PASTE_OFFSET = 1;

export type AlignEdge = 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom';
export type DistributeAxis = 'across' | 'down';

export type PlanClip =
  | { list: 'rooms'; item: Room }
  | { list: 'doors'; item: Door }
  | { list: 'windows'; item: Window }
  | { list: 'stairs'; item: Stair }
  | { list: 'elevators'; item: Elevator }
  | { list: 'exits'; item: Exit }
  | { list: 'labels'; item: PlanLabel }
  | { list: 'walls'; item: Wall };

const round = (value: number) => Math.round(value * 100) / 100 + 0;

function rotatePoint(point: Point, center: Point, degrees: number): Point {
  const angle = (degrees * Math.PI) / 180;
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return {
    x: round(center.x + dx * Math.cos(angle) - dy * Math.sin(angle)),
    y: round(center.y + dx * Math.sin(angle) + dy * Math.cos(angle)),
  };
}

export function rotatePolygon(polygon: Point[], degrees: number): Point[] {
  const center = polygonCentroid(polygon);
  return polygon.map((point) => rotatePoint(point, center, degrees));
}

export function rotateWall(wall: Wall, degrees: number): Wall {
  const center = { x: (wall.x1 + wall.x2) / 2, y: (wall.y1 + wall.y2) / 2 };
  const a = rotatePoint({ x: wall.x1, y: wall.y1 }, center, degrees);
  const b = rotatePoint({ x: wall.x2, y: wall.y2 }, center, degrees);
  return { ...wall, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
}

export function movePolygon(polygon: Point[], dx: number, dy: number): Point[] {
  return polygon.map((point) => ({ x: point.x + dx, y: point.y + dy }));
}

/** Lines the chosen rooms up with the outermost one, or the group's middle. */
export function alignRooms(rooms: Room[], ids: string[], edge: AlignEdge): Room[] {
  const chosen = rooms.filter((room) => ids.includes(room.id));
  if (chosen.length < 2) return rooms;
  const all = polygonBounds(chosen.flatMap((room) => room.polygon));
  return rooms.map((room) => {
    if (!ids.includes(room.id)) return room;
    const b = polygonBounds(room.polygon);
    const dx =
      edge === 'left'
        ? all.minX - b.minX
        : edge === 'right'
          ? all.maxX - b.maxX
          : edge === 'center'
            ? (all.minX + all.maxX) / 2 - (b.minX + b.maxX) / 2
            : 0;
    const dy =
      edge === 'top'
        ? all.minY - b.minY
        : edge === 'bottom'
          ? all.maxY - b.maxY
          : edge === 'middle'
            ? (all.minY + all.maxY) / 2 - (b.minY + b.maxY) / 2
            : 0;
    return { ...room, polygon: movePolygon(room.polygon, dx, dy) };
  });
}

/** Evens out the gaps between three or more rooms, leaving the two outer rooms in place. */
export function distributeRooms(rooms: Room[], ids: string[], axis: DistributeAxis): Room[] {
  const chosen = rooms.filter((room) => ids.includes(room.id));
  if (chosen.length < 3) return rooms;
  const span = (room: Room) => {
    const b = polygonBounds(room.polygon);
    return axis === 'across' ? ([b.minX, b.maxX] as const) : ([b.minY, b.maxY] as const);
  };
  const sorted = [...chosen].sort((a, b) => span(a)[0] - span(b)[0]);
  const first = span(sorted[0]!);
  const last = span(sorted[sorted.length - 1]!);
  const sizes = sorted.reduce((total, room) => total + (span(room)[1] - span(room)[0]), 0);
  const gap = (last[1] - first[0] - sizes) / (sorted.length - 1);
  const moved = new Map<string, Point[]>();
  let cursor = first[0];
  for (const room of sorted) {
    const [start, end] = span(room);
    const shift = cursor - start;
    moved.set(
      room.id,
      axis === 'across' ? movePolygon(room.polygon, shift, 0) : movePolygon(room.polygon, 0, shift),
    );
    cursor += end - start + gap;
  }
  return rooms.map((room) => {
    const polygon = moved.get(room.id);
    return polygon ? { ...room, polygon } : room;
  });
}

function offsetClip(clip: PlanClip, id: string): PlanClip {
  const by = PASTE_OFFSET;
  switch (clip.list) {
    case 'rooms':
      // A class has one home room, so the copy starts without one.
      return {
        list: 'rooms',
        item: {
          ...clip.item,
          id,
          homeClassId: undefined,
          polygon: movePolygon(clip.item.polygon, by, by),
        },
      };
    case 'walls': {
      const wall = clip.item;
      return {
        list: 'walls',
        item: {
          ...wall,
          id,
          x1: wall.x1 + by,
          y1: wall.y1 + by,
          x2: wall.x2 + by,
          y2: wall.y2 + by,
        },
      };
    }
    default:
      return {
        ...clip,
        item: { ...clip.item, id, x: clip.item.x + by, y: clip.item.y + by },
      } as PlanClip;
  }
}

/** Adds a copy, shifted a little so it can be seen on top of the original. */
export function pasteClip(level: Level, clip: PlanClip, id: string): Level {
  const copy = offsetClip(clip, id);
  return { ...level, [copy.list]: [...level[copy.list], copy.item] };
}
