import { z } from 'zod';
import { PLAN_KEY_PATTERN } from '../uploads/service';

export const PLAN_SCHEMA_VERSION = 1;
export const PLAN_MAX_BYTES = 2 * 1024 * 1024;
export const PLAN_WARN_BYTES = 1.5 * 1024 * 1024;

export const ROOM_TYPES = [
  'classroom',
  'clinic',
  'restroom',
  'hallway',
  'stairs',
  'exit',
  'office',
  'gym',
  'library',
  'outdoor',
  'other',
] as const;
export type RoomType = (typeof ROOM_TYPES)[number];

export const ROOM_COLORS: Record<RoomType, string> = {
  classroom: '#90A4AE',
  clinic: '#81C784',
  restroom: '#4DB6AC',
  hallway: '#E0E0E0',
  stairs: '#9E9E9E',
  exit: '#64B5F6',
  office: '#B39DDB',
  gym: '#FFB74D',
  library: '#A1887F',
  outdoor: '#C5E1A5',
  other: '#CFD8DC',
};

export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  classroom: 'Classroom',
  clinic: 'Clinic',
  restroom: 'Restroom',
  hallway: 'Hallway',
  stairs: 'Stairs',
  exit: 'Exit',
  office: 'Office',
  gym: 'Gym',
  library: 'Library',
  outdoor: 'Outdoor',
  other: 'Other',
};

const coordinate = z.number().finite();
export const PointSchema = z.object({ x: coordinate, y: coordinate });
export type Point = z.infer<typeof PointSchema>;

export const RoomSchema = z.object({
  id: z.string().min(1),
  name: z.string().max(60),
  type: z.enum(ROOM_TYPES),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  polygon: z.array(PointSchema).min(3),
  capacity: z.number().int().nonnegative().optional(),
  homeClassId: z.string().uuid().optional(),
});
export type Room = z.infer<typeof RoomSchema>;

export const DoorSchema = z.object({
  id: z.string().min(1),
  x: coordinate,
  y: coordinate,
  rotation: z.number().finite().default(0),
  width: z.number().positive().default(1),
});
export type Door = z.infer<typeof DoorSchema>;

export const StairSchema = z.object({
  id: z.string().min(1),
  x: coordinate,
  y: coordinate,
  width: z.number().positive().default(3),
  height: z.number().positive().default(3),
  label: z.string().max(40).optional(),
});
export type Stair = z.infer<typeof StairSchema>;

export const ElevatorSchema = z.object({
  id: z.string().min(1),
  x: coordinate,
  y: coordinate,
  width: z.number().positive().default(3),
  height: z.number().positive().default(3),
  label: z.string().max(40).optional(),
});
export type Elevator = z.infer<typeof ElevatorSchema>;

export const WindowSchema = z.object({
  id: z.string().min(1),
  x: coordinate,
  y: coordinate,
  rotation: z.number().finite().default(0),
  width: z.number().positive().default(1.5),
});
export type Window = z.infer<typeof WindowSchema>;

export const WallSchema = z.object({
  id: z.string().min(1),
  x1: coordinate,
  y1: coordinate,
  x2: coordinate,
  y2: coordinate,
});
export type Wall = z.infer<typeof WallSchema>;

export const ExitSchema = z.object({
  id: z.string().min(1),
  x: coordinate,
  y: coordinate,
  label: z.string().max(40).optional(),
});
export type Exit = z.infer<typeof ExitSchema>;

export const PlanLabelSchema = z.object({
  id: z.string().min(1),
  x: coordinate,
  y: coordinate,
  text: z.string().min(1).max(80),
});
export type PlanLabel = z.infer<typeof PlanLabelSchema>;

export const BackgroundSchema = z.object({
  key: z.string().regex(PLAN_KEY_PATTERN),
  opacity: z.number().min(0).max(1).default(0.5),
  offsetX: coordinate.default(0),
  offsetY: coordinate.default(0),
  metersPerPixel: z.number().positive().default(0.05),
  widthPx: z.number().positive().optional(),
  heightPx: z.number().positive().optional(),
});
export type Background = z.infer<typeof BackgroundSchema>;

export const LevelSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(40),
  rooms: z.array(RoomSchema).default([]),
  doors: z.array(DoorSchema).default([]),
  windows: z.array(WindowSchema).default([]),
  walls: z.array(WallSchema).default([]),
  stairs: z.array(StairSchema).default([]),
  elevators: z.array(ElevatorSchema).default([]),
  exits: z.array(ExitSchema).default([]),
  labels: z.array(PlanLabelSchema).default([]),
  background: BackgroundSchema.nullable().default(null),
});
export type Level = z.infer<typeof LevelSchema>;

export const BuildingSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  levels: z.array(LevelSchema).min(1),
});
export type Building = z.infer<typeof BuildingSchema>;

export const FloorPlanSchema = z.object({
  schemaVersion: z.literal(PLAN_SCHEMA_VERSION),
  buildings: z.array(BuildingSchema),
});
export type FloorPlan = z.infer<typeof FloorPlanSchema>;

export function parseFloorPlan(json: unknown): FloorPlan {
  return FloorPlanSchema.parse(json);
}

function emptyLevel(id: string, name: string): Level {
  return {
    id,
    name,
    rooms: [],
    doors: [],
    windows: [],
    walls: [],
    stairs: [],
    elevators: [],
    exits: [],
    labels: [],
    background: null,
  };
}

/** Main Building (1F to Rooftop) and Grounds, the school's starting structure. */
export function defaultPlan(): FloorPlan {
  return {
    schemaVersion: PLAN_SCHEMA_VERSION,
    buildings: [
      {
        id: 'main',
        name: 'Main Building',
        levels: [
          emptyLevel('main-1f', '1F'),
          emptyLevel('main-2f', '2F'),
          emptyLevel('main-3f', '3F'),
          emptyLevel('main-4f', '4F'),
          emptyLevel('main-roof', 'Rooftop'),
        ],
      },
      { id: 'grounds', name: 'Grounds', levels: [emptyLevel('grounds-out', 'Outdoor')] },
    ],
  };
}

export const PIN_KINDS = ['hazard', 'safe_zone', 'exit', 'assembly', 'meetup'] as const;
export type PinKind = (typeof PIN_KINDS)[number];

export const PIN_LABELS: Record<PinKind, string> = {
  hazard: 'Hazard',
  safe_zone: 'Safe zone',
  exit: 'Exit',
  assembly: 'Assembly point',
  meetup: 'Meet-up point',
};
