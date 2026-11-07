import { findRoomAt, pointInPolygon, polygonCentroid, polygonsOverlap } from './geometry';
import type { Building, FloorPlan, Level, Point, Room } from './schema';

/** Rooms rarely touch their hallway exactly, so walking this close to one counts as being in it. */
const HALLWAY_REACH = 1;
const CELL = 1;
const STAIR_COST = 6;
const MAX_SNAP = 6;

export type RoutePlace = Point & { levelId: string };
export type RouteLeg = {
  levelId: string;
  points: Point[];
  /** What to do on this floor; null when the route stays on one floor. */
  note: string | null;
  /** Where this floor's stairs are, so the map can mark them. */
  stairs: Point[];
};
export type Route = {
  /** True when no walkable path was found and the legs are a straight line. */
  direct: boolean;
  legs: RouteLeg[];
  /** The whole journey in a line, when it changes floor. */
  instruction: string | null;
  /** Which way the stairs go, when it changes floor. */
  direction: 'up' | 'down' | null;
};

type Grid = {
  level: Level;
  index: number;
  minX: number;
  minY: number;
  columns: number;
  rows: number;
  walkable: Uint8Array;
};

const direct = (from: RoutePlace, to: RoutePlace): Route => ({
  direct: true,
  legs:
    from.levelId === to.levelId
      ? [{ levelId: from.levelId, points: [from, to], note: null, stairs: [] }]
      : [
          { levelId: from.levelId, points: [from], note: null, stairs: [] },
          { levelId: to.levelId, points: [to], note: null, stairs: [] },
        ],
  instruction: null,
  direction: null,
});

export function distanceToSegment(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  const t =
    length === 0
      ? 0
      : Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length));
  return Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy);
}

function nearPolygon(point: Point, polygon: Point[], reach: number): boolean {
  if (pointInPolygon(point, polygon)) return true;
  return polygon.some(
    (corner, i) => distanceToSegment(point, corner, polygon[(i + 1) % polygon.length]!) <= reach,
  );
}

const cellCenter = (grid: Grid, column: number, row: number): Point => ({
  x: grid.minX + (column + 0.5) * CELL,
  y: grid.minY + (row + 0.5) * CELL,
});

function nearestCell(grid: Grid, point: Point): number | null {
  let best: number | null = null;
  let bestDistance = MAX_SNAP;
  for (let row = 0; row < grid.rows; row++) {
    for (let column = 0; column < grid.columns; column++) {
      const cell = row * grid.columns + column;
      if (!grid.walkable[cell]) continue;
      const center = cellCenter(grid, column, row);
      const d = Math.hypot(center.x - point.x, center.y - point.y);
      if (d < bestDistance) {
        best = cell;
        bestDistance = d;
      }
    }
  }
  return best;
}

function buildGrid(level: Level, index: number, extra: Room[]): Grid | null {
  const corners = level.rooms.flatMap((room) => room.polygon);
  if (corners.length === 0) return null;
  const minX = Math.floor(Math.min(...corners.map((p) => p.x))) - 2;
  const minY = Math.floor(Math.min(...corners.map((p) => p.y))) - 2;
  const maxX = Math.ceil(Math.max(...corners.map((p) => p.x))) + 2;
  const maxY = Math.ceil(Math.max(...corners.map((p) => p.y))) + 2;
  const columns = Math.ceil((maxX - minX) / CELL);
  const rows = Math.ceil((maxY - minY) / CELL);
  const grid: Grid = {
    level,
    index,
    minX,
    minY,
    columns,
    rows,
    walkable: new Uint8Array(columns * rows),
  };
  const hallways = level.rooms.filter((room) => room.type === 'hallway');
  const open = [...level.rooms.filter((room) => room.type === 'stairs'), ...extra];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const center = cellCenter(grid, column, row);
      const walkable =
        hallways.some((room) => nearPolygon(center, room.polygon, HALLWAY_REACH)) ||
        open.some((room) => pointInPolygon(center, room.polygon));
      grid.walkable[row * columns + column] = walkable ? 1 : 0;
    }
  }
  return grid;
}

/** Cheapest-first search; small enough that a sorted list of open cells would do, but plans grow. */
class Queue {
  private items: { node: number; cost: number }[] = [];
  get size() {
    return this.items.length;
  }
  push(node: number, cost: number) {
    const items = this.items;
    items.push({ node, cost });
    let i = items.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (items[parent]!.cost <= items[i]!.cost) break;
      [items[parent], items[i]] = [items[i]!, items[parent]!];
      i = parent;
    }
  }
  pop() {
    const items = this.items;
    const top = items[0]!;
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = left + 1;
        let small = i;
        if (left < items.length && items[left]!.cost < items[small]!.cost) small = left;
        if (right < items.length && items[right]!.cost < items[small]!.cost) small = right;
        if (small === i) break;
        [items[small], items[i]] = [items[i]!, items[small]!];
        i = small;
      }
    }
    return top;
  }
}

/** Drops the middle of straight runs, so the line has corners only where the path turns. */
function simplify(points: Point[]): Point[] {
  return points.filter((point, i) => {
    const before = points[i - 1];
    const after = points[i + 1];
    if (!before || !after) return true;
    const cross =
      (point.x - before.x) * (after.y - point.y) - (point.y - before.y) * (after.x - point.x);
    return Math.abs(cross) > 1e-6;
  });
}

function stairLinks(grids: Grid[], offsets: number[]) {
  const links = new Map<number, number[]>();
  const link = (a: number, b: number) => {
    links.set(a, [...(links.get(a) ?? []), b]);
    links.set(b, [...(links.get(b) ?? []), a]);
  };
  for (let i = 0; i + 1 < grids.length; i++) {
    const lower = grids[i]!;
    const upper = grids[i + 1]!;
    if (upper.index !== lower.index + 1) continue;
    for (const a of lower.level.rooms.filter((room) => room.type === 'stairs')) {
      for (const b of upper.level.rooms.filter((room) => room.type === 'stairs')) {
        if (!polygonsOverlap(a.polygon, b.polygon)) continue;
        const cellA = nearestCell(lower, polygonCentroid(a.polygon));
        const cellB = nearestCell(upper, polygonCentroid(b.polygon));
        if (cellA !== null && cellB !== null) link(offsets[i]! + cellA, offsets[i + 1]! + cellB);
      }
    }
  }
  return links;
}

function legNote(index: number, count: number, direction: 'up' | 'down', floor: string) {
  if (count < 2) return null;
  if (index === 0) return `Follow the line to the stairs, then go ${direction} to ${floor}.`;
  if (index === count - 1) return `Leave the stairs here and follow the line.`;
  return `Stay on the stairs and keep going ${direction} to ${floor}.`;
}

function describeLegs(legs: Omit<RouteLeg, 'note' | 'stairs'>[], building: Building) {
  const position = (levelId: string) => building.levels.findIndex((item) => item.id === levelId);
  const last = legs[legs.length - 1]!;
  const direction: 'up' | 'down' =
    position(last.levelId) < position(legs[0]!.levelId) ? 'down' : 'up';
  const floor = building.levels[position(last.levelId)]!.name;
  return {
    direction: legs.length > 1 ? direction : null,
    instruction: legs.length > 1 ? `Take the stairs ${direction} to ${floor}` : null,
    legs: legs.map((leg, index): RouteLeg => {
      const points = simplify(leg.points);
      const stairs: Point[] = [];
      if (legs.length > 1 && index > 0) stairs.push(points[0]!);
      if (legs.length > 1 && index < legs.length - 1 && (index === 0 || points.length > 1)) {
        stairs.push(points[points.length - 1]!);
      }
      return {
        levelId: leg.levelId,
        points,
        stairs,
        note: legNote(index, legs.length, direction, floor),
      };
    }),
  };
}

/**
 * Walks hallways and stairs from one place to another. Stairs connect when they overlap on
 * neighbouring levels. Elevators are never used: a route may be followed in an emergency.
 */
export function findRoute(plan: FloorPlan, from: RoutePlace, to: RoutePlace): Route {
  const building = plan.buildings.find((item) =>
    item.levels.some((level) => level.id === from.levelId),
  );
  if (!building?.levels.some((level) => level.id === to.levelId)) return direct(from, to);

  const position = (levelId: string) => building.levels.findIndex((item) => item.id === levelId);
  const lowest = Math.min(position(from.levelId), position(to.levelId));
  const highest = Math.max(position(from.levelId), position(to.levelId));

  const grids: Grid[] = [];
  building.levels.forEach((level, index) => {
    // A route between two floors never needs the floors outside them.
    if (index < lowest || index > highest) return;
    const ends = [from, to]
      .filter((place) => place.levelId === level.id)
      .map((place) => findRoomAt(level.rooms, place))
      .filter((room): room is Room => room !== null);
    const grid = buildGrid(level, index, ends);
    if (grid) grids.push(grid);
  });
  const offsets: number[] = [];
  let total = 0;
  for (const grid of grids) {
    offsets.push(total);
    total += grid.walkable.length;
  }
  const gridIndex = (levelId: string) => grids.findIndex((grid) => grid.level.id === levelId);
  const startGrid = gridIndex(from.levelId);
  const goalGrid = gridIndex(to.levelId);
  if (startGrid < 0 || goalGrid < 0) return direct(from, to);
  const startCell = nearestCell(grids[startGrid]!, from);
  const goalCell = nearestCell(grids[goalGrid]!, to);
  if (startCell === null || goalCell === null) return direct(from, to);

  const start = offsets[startGrid]! + startCell;
  const goal = offsets[goalGrid]! + goalCell;
  const links = stairLinks(grids, offsets);
  const costs = new Float64Array(total).fill(Infinity);
  const previous = new Int32Array(total).fill(-1);
  const queue = new Queue();
  costs[start] = 0;
  queue.push(start, 0);

  const locate = (node: number) => {
    let g = grids.length - 1;
    while (offsets[g]! > node) g--;
    return { g, cell: node - offsets[g]! };
  };

  while (queue.size > 0) {
    const { node, cost } = queue.pop();
    if (node === goal) break;
    if (cost > costs[node]!) continue;
    const { g, cell } = locate(node);
    const grid = grids[g]!;
    const row = Math.floor(cell / grid.columns);
    const column = cell % grid.columns;
    const visit = (next: number, step: number) => {
      if (cost + step < costs[next]!) {
        costs[next] = cost + step;
        previous[next] = node;
        queue.push(next, cost + step);
      }
    };
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const nextRow = row + dy;
        const nextColumn = column + dx;
        if (nextRow < 0 || nextColumn < 0 || nextRow >= grid.rows || nextColumn >= grid.columns) {
          continue;
        }
        const nextCell = nextRow * grid.columns + nextColumn;
        if (!grid.walkable[nextCell]) continue;
        if (dx !== 0 && dy !== 0) {
          // No cutting across the corner of something that isn't walkable.
          const side = grid.walkable[row * grid.columns + nextColumn];
          const below = grid.walkable[nextRow * grid.columns + column];
          if (!side || !below) continue;
        }
        visit(offsets[g]! + nextCell, Math.hypot(dx, dy));
      }
    }
    for (const next of links.get(node) ?? []) visit(next, STAIR_COST);
  }
  if (costs[goal] === Infinity) return direct(from, to);

  const path: number[] = [];
  for (let node = goal; node !== -1; node = previous[node]!) path.unshift(node);

  const legs: { levelId: string; points: Point[] }[] = [];
  for (const node of path) {
    const { g, cell } = locate(node);
    const grid = grids[g]!;
    const point = cellCenter(grid, cell % grid.columns, Math.floor(cell / grid.columns));
    const last = legs[legs.length - 1];
    if (last?.levelId === grid.level.id) last.points.push(point);
    else legs.push({ levelId: grid.level.id, points: [point] });
  }
  legs[0]!.points.unshift(from);
  legs[legs.length - 1]!.points.push(to);
  return { direct: false, ...describeLegs(legs, building) };
}
