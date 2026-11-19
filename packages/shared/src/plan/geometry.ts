import type { FloorPlan, Level, Point, Room } from './schema';

const EPSILON = 1e-9;

export function snapToGrid(value: number, grid = 0.5): number {
  return Math.round(value / grid) * grid;
}

export function snapPoint(point: Point, grid = 0.5): Point {
  return { x: snapToGrid(point.x, grid), y: snapToGrid(point.y, grid) };
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function cross(o: Point, a: Point, b: Point): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
}

function onSegment(p: Point, a: Point, b: Point): boolean {
  if (Math.abs(cross(a, b, p)) > EPSILON) return false;
  return (
    p.x >= Math.min(a.x, b.x) - EPSILON &&
    p.x <= Math.max(a.x, b.x) + EPSILON &&
    p.y >= Math.min(a.y, b.y) - EPSILON &&
    p.y <= Math.max(a.y, b.y) + EPSILON
  );
}

/** True when the segments cross at a point inside both; touching ends don't count. */
function segmentsCross(a: Point, b: Point, c: Point, d: Point): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < -EPSILON && d3 * d4 < -EPSILON;
}

function edges(polygon: Point[]): [Point, Point][] {
  return polygon.map((point, i) => [point, polygon[(i + 1) % polygon.length]!]);
}

/** At least three points and no edge crossing or touching a non-adjacent edge. */
export function isValidPolygon(polygon: Point[]): boolean {
  if (polygon.length < 3) return false;
  if (polygonArea(polygon) < EPSILON) return false;
  const list = edges(polygon);
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      const adjacent = j === i + 1 || (i === 0 && j === list.length - 1);
      if (adjacent) continue;
      const [a, b] = list[i]!;
      const [c, d] = list[j]!;
      if (
        segmentsCross(a, b, c, d) ||
        onSegment(a, c, d) ||
        onSegment(b, c, d) ||
        onSegment(c, a, b) ||
        onSegment(d, a, b)
      ) {
        return false;
      }
    }
  }
  return true;
}

export function polygonArea(polygon: Point[]): number {
  let sum = 0;
  for (const [a, b] of edges(polygon)) sum += a.x * b.y - b.x * a.y;
  return Math.abs(sum) / 2;
}

export type Bounds = { minX: number; minY: number; maxX: number; maxY: number };

export function polygonBounds(polygon: Point[]): Bounds {
  const xs = polygon.map((p) => p.x);
  const ys = polygon.map((p) => p.y);
  return {
    minX: Math.min(...xs),
    minY: Math.min(...ys),
    maxX: Math.max(...xs),
    maxY: Math.max(...ys),
  };
}

/** Area plus bounding width and length, for the room properties sheet. */
export function polygonSize(polygon: Point[]) {
  const b = polygonBounds(polygon);
  return { area: polygonArea(polygon), width: b.maxX - b.minX, length: b.maxY - b.minY };
}

export function formatRoomSize(polygon: Point[]): string {
  const { area, width, length } = polygonSize(polygon);
  return `${area.toFixed(1)} m² · ${width.toFixed(1)} × ${length.toFixed(1)} m`;
}

export function polygonCentroid(polygon: Point[]): Point {
  let area = 0;
  let x = 0;
  let y = 0;
  for (const [a, b] of edges(polygon)) {
    const f = a.x * b.y - b.x * a.y;
    area += f;
    x += (a.x + b.x) * f;
    y += (a.y + b.y) * f;
  }
  if (Math.abs(area) < EPSILON) return polygon[0] ?? { x: 0, y: 0 };
  return { x: x / (3 * area), y: y / (3 * area) };
}

export function pointInPolygon(point: Point, polygon: Point[]): boolean {
  for (const [a, b] of edges(polygon)) if (onSegment(point, a, b)) return true;
  return strictlyInside(point, polygon);
}

function strictlyInside(point: Point, polygon: Point[]): boolean {
  for (const [a, b] of edges(polygon)) if (onSegment(point, a, b)) return false;
  let inside = false;
  for (const [a, b] of edges(polygon)) {
    const straddles = a.y > point.y !== b.y > point.y;
    if (straddles && point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

/** The smallest room containing the point, so a room inside a hallway wins. */
export function findRoomAt(rooms: Room[], point: Point): Room | null {
  const matches = rooms.filter((room) => pointInPolygon(point, room.polygon));
  matches.sort((a, b) => polygonArea(a.polygon) - polygonArea(b.polygon));
  return matches[0] ?? null;
}

/** Rooms that only share a wall don't overlap. */
export function polygonsOverlap(a: Point[], b: Point[]): boolean {
  for (const [p, q] of edges(a)) {
    for (const [r, s] of edges(b)) if (segmentsCross(p, q, r, s)) return true;
  }
  if (a.some((point) => strictlyInside(point, b))) return true;
  if (b.some((point) => strictlyInside(point, a))) return true;
  return strictlyInside(polygonCentroid(a), b) || strictlyInside(polygonCentroid(b), a);
}

export function findOverlaps(rooms: Room[]): [Room, Room][] {
  const pairs: [Room, Room][] = [];
  for (let i = 0; i < rooms.length; i++) {
    for (let j = i + 1; j < rooms.length; j++) {
      if (polygonsOverlap(rooms[i]!.polygon, rooms[j]!.polygon)) pairs.push([rooms[i]!, rooms[j]!]);
    }
  }
  return pairs;
}

export type RoutePin = { id: string; label: string; levelId: string; x: number; y: number };

/** Same-level pins win; other levels are used only when this level has none. */
export function nearestPin<T extends RoutePin>(
  pins: T[],
  from: Point & { levelId: string },
): T | null {
  const sameLevel = pins.filter((pin) => pin.levelId === from.levelId);
  const pool = sameLevel.length > 0 ? sameLevel : pins;
  let best: T | null = null;
  let bestDistance = Infinity;
  for (const pin of pool) {
    const d = distance(pin, from);
    if (d < bestDistance) {
      best = pin;
      bestDistance = d;
    }
  }
  return best;
}

/** Meters per pixel from two marked image points and the real length between them. */
export function scaleFromTwoPoints(a: Point, b: Point, realMeters: number): number {
  const pixels = distance(a, b);
  if (pixels <= 0 || realMeters <= 0) throw new Error('Mark two different points and a length.');
  return realMeters / pixels;
}

export type PublishIssue = {
  code: 'no_exit' | 'unnamed_rooms' | 'overlap';
  message: string;
  buildingId: string;
  levelId: string;
  roomIds: string[];
};

export type PublishCheck = { blocking: PublishIssue[]; warnings: PublishIssue[] };

function checkLevel(buildingId: string, level: Level, check: PublishCheck) {
  const base = { buildingId, levelId: level.id };
  if (level.exits.length === 0) {
    check.blocking.push({
      ...base,
      code: 'no_exit',
      message: `${level.name} has no exit`,
      roomIds: [],
    });
  }
  const unnamed = level.rooms.filter((room) => room.name.trim() === '');
  if (unnamed.length > 0) {
    const noun = unnamed.length === 1 ? 'room has' : 'rooms have';
    check.blocking.push({
      ...base,
      code: 'unnamed_rooms',
      message: `${unnamed.length} ${noun} no name`,
      roomIds: unnamed.map((room) => room.id),
    });
  }
  for (const [a, b] of findOverlaps(level.rooms)) {
    check.warnings.push({
      ...base,
      code: 'overlap',
      message: `${a.name || 'A room'} overlaps ${b.name || 'another room'}.`,
      roomIds: [a.id, b.id],
    });
  }
}

/** Blocking issues stop a publish; warnings ask "Publish anyway?". */
export function checkPublish(plan: FloorPlan): PublishCheck {
  const check: PublishCheck = { blocking: [], warnings: [] };
  for (const building of plan.buildings) {
    for (const level of building.levels) checkLevel(building.id, level, check);
  }
  return check;
}

/** The last building stays, so the plan always has a level to open. */
export function removeBuilding(plan: FloorPlan, buildingId: string): FloorPlan {
  if (plan.buildings.length <= 1) return plan;
  return { ...plan, buildings: plan.buildings.filter((building) => building.id !== buildingId) };
}

export type RoomLabel = { lines: string[]; fontSize: number; rotated: boolean };

const CHARACTER_WIDTH = 0.56;
const LINE_HEIGHT = 1.15;
const SIDE_ROOM = 0.92;
/** Smaller than this can't be read, so the name waits until the map is zoomed in. */
export const MIN_LABEL_SIZE = 5;

function largestFont(lines: string[], width: number, height: number, max: number) {
  const longest = Math.max(...lines.map((line) => line.length));
  return Math.min(
    max,
    (width * SIDE_ROOM) / (longest * CHARACTER_WIDTH),
    (height * SIDE_ROOM) / (lines.length * LINE_HEIGHT),
  );
}

/** Fits a room's name inside it: one line per " / " part, wrapped or sideways when that reads larger. */
export function fitRoomLabel(name: string, width: number, height: number, max: number): RoomLabel {
  const parts = name
    .split(' / ')
    .map((line) => line.trim())
    .filter(Boolean);
  if (parts.length === 0) return { lines: [], fontSize: 0, rotated: false };
  let best: RoomLabel = { lines: [], fontSize: 0, rotated: false };
  for (const lines of lineOptions(parts)) {
    const flat = largestFont(lines, width, height, max);
    const sideways = largestFont(lines, height, width, max);
    const rotated = sideways > flat * 1.15;
    const fontSize = rotated ? sideways : flat;
    if (fontSize > best.fontSize) best = { lines, fontSize, rotated };
  }
  return best.fontSize < MIN_LABEL_SIZE ? { lines: [], fontSize: 0, rotated: false } : best;
}

/** The name as written, then a one-line name wrapped at each of its spaces. */
function lineOptions(parts: string[]): string[][] {
  const words = parts[0]!.split(' ');
  if (parts.length > 1 || words.length < 2) return [parts];
  const wrapped = words
    .slice(1)
    .map((_, index) => [words.slice(0, index + 1).join(' '), words.slice(index + 1).join(' ')]);
  // "10 - Einstein" stays whole: the grade and section read as one name.
  return [parts, ...wrapped.filter(([first]) => !first!.endsWith('-') && first !== '-')].filter(
    (lines) => lines.length === 1 || !lines[1]!.startsWith('-'),
  );
}

/**
 * Labels that tell same-named rooms on one floor apart, numbered left to right as they sit on
 * the map ("Wash 1", "Wash 2"). Rooms with a unique name keep it unchanged.
 */
export function distinctRoomLabels(rooms: Pick<Room, 'id' | 'name' | 'polygon'>[]) {
  const groups = new Map<string, typeof rooms>();
  for (const room of rooms) {
    const key = room.name.trim().toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), room]);
  }
  const labels = new Map<string, string>();
  for (const group of groups.values()) {
    if (group.length === 1) {
      labels.set(group[0]!.id, group[0]!.name);
      continue;
    }
    const placed = group
      .map((room) => ({ room, center: polygonCentroid(room.polygon) }))
      .sort((a, b) => a.center.x - b.center.x || a.center.y - b.center.y);
    placed.forEach(({ room }, index) => labels.set(room.id, `${room.name.trim()} ${index + 1}`));
  }
  return labels;
}
