import { describe, expect, it } from 'vitest';
import {
  checkPublish,
  distance,
  distinctRoomLabels,
  findRoomAt,
  formatRoomSize,
  isValidPolygon,
  nearestPin,
  pointInPolygon,
  polygonArea,
  polygonSize,
  polygonsOverlap,
  scaleFromTwoPoints,
  snapPoint,
  snapToGrid,
} from './geometry';
import { defaultPlan, FloorPlanSchema, parseFloorPlan, type Room } from './schema';

const square = (x: number, y: number, size: number) => [
  { x, y },
  { x: x + size, y },
  { x: x + size, y: y + size },
  { x, y: y + size },
];

const room = (id: string, name: string, polygon = square(0, 0, 4)): Room => ({
  id,
  name,
  type: 'classroom',
  color: '#90A4AE',
  polygon,
});

describe('snap', () => {
  it('snaps to the 0.5 m grid', () => {
    expect(snapToGrid(1.26)).toBe(1.5);
    expect(snapToGrid(1.24)).toBe(1);
    expect(snapPoint({ x: 0.3, y: 2.74 })).toEqual({ x: 0.5, y: 2.5 });
  });
});

describe('polygons', () => {
  it('needs three points and no self-intersection', () => {
    expect(isValidPolygon(square(0, 0, 2))).toBe(true);
    expect(
      isValidPolygon([
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ]),
    ).toBe(false);
    expect(
      isValidPolygon([
        { x: 0, y: 0 },
        { x: 2, y: 2 },
        { x: 2, y: 0 },
        { x: 0, y: 2 },
      ]),
    ).toBe(false);
  });

  it('rejects collinear points', () => {
    expect(
      isValidPolygon([
        { x: 0, y: 0 },
        { x: 1, y: 0 },
        { x: 2, y: 0 },
      ]),
    ).toBe(false);
  });

  it('measures area and size in meters', () => {
    const rect = [
      { x: 0, y: 0 },
      { x: 8, y: 0 },
      { x: 8, y: 7 },
      { x: 0, y: 7 },
    ];
    expect(polygonArea(rect)).toBe(56);
    expect(polygonSize(rect)).toEqual({ area: 56, width: 8, length: 7 });
    expect(formatRoomSize(rect)).toBe('56.0 m² · 8.0 × 7.0 m');
  });

  it('finds points inside, on the edge and outside', () => {
    const shape = square(0, 0, 4);
    expect(pointInPolygon({ x: 2, y: 2 }, shape)).toBe(true);
    expect(pointInPolygon({ x: 0, y: 2 }, shape)).toBe(true);
    expect(pointInPolygon({ x: 5, y: 2 }, shape)).toBe(false);
  });

  it('prefers the smaller room at a point', () => {
    const hall = room('hall', 'Hall', square(0, 0, 10));
    const clinic = room('clinic', 'Clinic', square(2, 2, 2));
    expect(findRoomAt([hall, clinic], { x: 3, y: 3 })?.id).toBe('clinic');
    expect(findRoomAt([hall, clinic], { x: 8, y: 8 })?.id).toBe('hall');
    expect(findRoomAt([hall], { x: 30, y: 30 })).toBeNull();
  });
});

describe('polygonsOverlap', () => {
  it('detects overlap and containment', () => {
    expect(polygonsOverlap(square(0, 0, 4), square(2, 2, 4))).toBe(true);
    expect(polygonsOverlap(square(0, 0, 10), square(2, 2, 2))).toBe(true);
    expect(polygonsOverlap(square(0, 0, 4), square(0, 0, 4))).toBe(true);
  });

  it('allows rooms that only share a wall', () => {
    expect(polygonsOverlap(square(0, 0, 4), square(4, 0, 4))).toBe(false);
    expect(polygonsOverlap(square(0, 0, 4), square(10, 0, 4))).toBe(false);
  });
});

describe('routes and scale', () => {
  const pins = [
    { id: 'a', label: 'North', levelId: '1f', x: 0, y: 0 },
    { id: 'b', label: 'South', levelId: '1f', x: 10, y: 0 },
    { id: 'c', label: 'Roof', levelId: '2f', x: 8, y: 0 },
  ];

  it('picks the nearest point on the same level', () => {
    expect(nearestPin(pins, { levelId: '1f', x: 8, y: 0 })?.id).toBe('b');
  });

  it('falls back to any level', () => {
    expect(nearestPin(pins, { levelId: '3f', x: 1, y: 0 })?.id).toBe('a');
    expect(nearestPin([], { levelId: '3f', x: 1, y: 0 })).toBeNull();
  });

  it('computes meters per pixel from two points', () => {
    expect(scaleFromTwoPoints({ x: 0, y: 0 }, { x: 300, y: 400 }, 25)).toBeCloseTo(0.05);
    expect(() => scaleFromTwoPoints({ x: 1, y: 1 }, { x: 1, y: 1 }, 5)).toThrow();
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});

describe('checkPublish', () => {
  const plan = () => {
    const base = defaultPlan();
    base.buildings = [
      {
        id: 'main',
        name: 'Main',
        levels: [
          {
            id: '2f',
            name: '2F',
            rooms: [],
            doors: [],
            windows: [],
            walls: [],
            stairs: [],
            elevators: [],
            exits: [{ id: 'e', x: 0, y: 0 }],
            labels: [],
            background: null,
          },
        ],
      },
    ];
    return base;
  };

  it('passes a clean plan', () => {
    expect(checkPublish(plan())).toEqual({ blocking: [], warnings: [] });
  });

  it('blocks a level with no exit', () => {
    const p = plan();
    p.buildings[0]!.levels[0]!.exits = [];
    expect(checkPublish(p).blocking[0]?.message).toBe('2F has no exit');
  });

  it('blocks unnamed rooms and lists them', () => {
    const p = plan();
    p.buildings[0]!.levels[0]!.rooms = [
      room('a', ' ', square(0, 0, 2)),
      room('b', '', square(5, 0, 2)),
      room('c', '', square(10, 0, 2)),
    ];
    const issue = checkPublish(p).blocking[0];
    expect(issue?.message).toBe('3 rooms have no name');
    expect(issue?.roomIds).toEqual(['a', 'b', 'c']);
  });

  it('warns about overlaps without blocking', () => {
    const p = plan();
    p.buildings[0]!.levels[0]!.rooms = [
      room('a', 'Room 201', square(0, 0, 4)),
      room('b', 'Room 202', square(2, 2, 4)),
    ];
    const result = checkPublish(p);
    expect(result.blocking).toEqual([]);
    expect(result.warnings[0]?.message).toBe('Room 201 overlaps Room 202.');
  });
});

describe('FloorPlanSchema', () => {
  it('accepts the default plan', () => {
    expect(parseFloorPlan(defaultPlan()).buildings).toHaveLength(2);
  });

  it('rejects malformed JSON and unknown versions', () => {
    expect(FloorPlanSchema.safeParse({ buildings: 'none' }).success).toBe(false);
    expect(FloorPlanSchema.safeParse({ ...defaultPlan(), schemaVersion: 99 }).success).toBe(false);
    const broken = defaultPlan();
    (broken.buildings[0]!.levels[0]!.rooms as unknown[]).push({ id: 'x', polygon: [] });
    expect(FloorPlanSchema.safeParse(broken).success).toBe(false);
  });

  it('refuses background keys outside the plan folder', () => {
    const plan = defaultPlan();
    plan.buildings[0]!.levels[0]!.background = {
      key: '../../secret.png',
      opacity: 0.5,
      offsetX: 0,
      offsetY: 0,
      metersPerPixel: 0.05,
    };
    expect(FloorPlanSchema.safeParse(plan).success).toBe(false);
  });
});

describe('distinctRoomLabels', () => {
  const square = (x: number, y: number) => [
    { x, y },
    { x: x + 1, y },
    { x: x + 1, y: y + 1 },
    { x, y: y + 1 },
  ];

  it('numbers same-named rooms left to right and leaves unique names alone', () => {
    const labels = distinctRoomLabels([
      { id: 'w2', name: 'Wash', polygon: square(10, 0) },
      { id: 'lib', name: 'Library', polygon: square(5, 0) },
      { id: 'w1', name: 'Wash', polygon: square(0, 0) },
      { id: 'w3', name: 'wash ', polygon: square(10, 5) },
    ]);
    expect(labels.get('lib')).toBe('Library');
    expect(labels.get('w1')).toBe('Wash 1');
    expect(labels.get('w2')).toBe('Wash 2');
    expect(labels.get('w3')).toBe('wash 3');
  });
});
