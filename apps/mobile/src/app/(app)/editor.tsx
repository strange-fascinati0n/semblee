import {
  alignRooms,
  ClassListResponse,
  distanceToSegment,
  distributeRooms,
  formatDateTime,
  isValidPolygon,
  MapResponse,
  OkResponse,
  pasteClip,
  PIN_KINDS,
  PIN_LABELS,
  PlanVersionsResponse,
  polygonBounds,
  removeBuilding,
  ROTATE_STEP,
  rotatePolygon,
  rotateWall,
  ROOM_COLORS,
  ROOM_TYPE_LABELS,
  ROOM_TYPES,
  scaleFromTwoPoints,
  snapPoint,
  UploadUrlResponse,
  distance,
  findRoomAt,
  type AlignEdge,
  type Building,
  type DistributeAxis,
  type FloorPlan,
  type Level,
  type PinKind,
  type PlanClip,
  type Point,
  type PublishIssue,
  type Room,
  type RoomType,
  type Wall,
} from '@semblee/shared';
import * as ImagePicker from 'expo-image-picker';
import * as ScreenOrientation from 'expo-screen-orientation';
import { Stack, useFocusEffect } from 'expo-router';
import {
  AppWindow,
  ArrowUpDown,
  DoorOpen,
  Footprints,
  Hexagon,
  Image as ImageIcon,
  Layers as LayersIcon,
  LogOut,
  MapPin,
  Minus,
  MousePointer2,
  Redo2,
  Ruler,
  Settings2,
  Square,
  SquareDashed,
  Type,
  Undo2,
  type LucideIcon,
} from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { Circle, Line, Polygon, Rect } from 'react-native-svg';
import { toast } from 'sonner-native';
import { z } from 'zod';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Field } from '@/components/field';
import { FilterRow } from '@/components/filter-row';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ALL_LAYERS, FloorCanvas, type CanvasPin, type Layers } from '@/features/plan/floor-canvas';
import { LegendSheet } from '@/features/plan/legend';
import { LevelSwitcher } from '@/features/plan/level-switcher';
import { useDraft } from '@/features/plan/use-draft';
import { api, errorMessage } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

type Tool =
  | 'select'
  | 'rect'
  | 'poly'
  | 'door'
  | 'stairs'
  | 'exit'
  | 'wall'
  | 'window'
  | 'elevator'
  | 'label'
  | 'pin'
  | 'multi'
  | 'bg-move'
  | 'bg-scale';

const TOOLS: { id: Tool; label: string; caption: string; icon: LucideIcon }[] = [
  { id: 'select', label: 'Select', caption: 'Select', icon: MousePointer2 },
  { id: 'rect', label: 'Rectangle room', caption: 'Room', icon: Square },
  { id: 'poly', label: 'Polygon room', caption: 'Shape', icon: Hexagon },
  { id: 'door', label: 'Door', caption: 'Door', icon: DoorOpen },
  { id: 'stairs', label: 'Stairs', caption: 'Stairs', icon: Footprints },
  { id: 'exit', label: 'Exit', caption: 'Exit', icon: LogOut },
  { id: 'wall', label: 'Wall', caption: 'Wall', icon: Minus },
  { id: 'window', label: 'Window', caption: 'Window', icon: AppWindow },
  { id: 'elevator', label: 'Elevator', caption: 'Elevator', icon: ArrowUpDown },
  { id: 'label', label: 'Text label', caption: 'Text', icon: Type },
  { id: 'pin', label: 'Pin', caption: 'Pin', icon: MapPin },
  { id: 'multi', label: 'Select several rooms', caption: 'Several', icon: SquareDashed },
];

/** Pins are drawn large, so a tap this close counts as a tap on the pin. */
const PIN_TAP_METERS = 2.5;

const ALIGN_EDGES: { edge: AlignEdge; label: string }[] = [
  { edge: 'left', label: 'Left' },
  { edge: 'center', label: 'Center' },
  { edge: 'right', label: 'Right' },
  { edge: 'top', label: 'Top' },
  { edge: 'middle', label: 'Middle' },
  { edge: 'bottom', label: 'Bottom' },
];
const DISTRIBUTE_AXES: { axis: DistributeAxis; label: string }[] = [
  { axis: 'across', label: 'Space evenly across' },
  { axis: 'down', label: 'Space evenly down' },
];

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

const PublishResult = z.object({
  published: z.boolean(),
  blocking: z.array(z.custom<PublishIssue>()),
  warnings: z.array(z.custom<PublishIssue>()),
});

function rectangle(a: Point, b: Point): Point[] {
  return [
    { x: a.x, y: a.y },
    { x: b.x, y: a.y },
    { x: b.x, y: b.y },
    { x: a.x, y: b.y },
  ];
}

function isAxisRectangle(polygon: Point[]) {
  if (polygon.length !== 4) return false;
  return polygon.every((point, i) => {
    const next = polygon[(i + 1) % 4]!;
    return point.x === next.x || point.y === next.y;
  });
}

type Drag =
  | { kind: 'draw'; start: Point }
  | { kind: 'move'; roomId: string; start: Point; original: Point[] }
  | { kind: 'vertex'; roomId: string; index: number; original: Point[] }
  | {
      kind: 'item';
      list: 'doors' | 'windows' | 'stairs' | 'elevators' | 'exits' | 'labels';
      id: string;
      start: Point;
      x: number;
      y: number;
    }
  | { kind: 'background'; start: Point; x: number; y: number }
  | { kind: 'wall-draw'; start: Point }
  | { kind: 'wall'; id: string; start: Point; original: Wall };

function replaceLevel(
  plan: FloorPlan,
  buildingId: string,
  levelId: string,
  change: (level: Level) => Level,
): FloorPlan {
  return {
    ...plan,
    buildings: plan.buildings.map((building) =>
      building.id !== buildingId
        ? building
        : {
            ...building,
            levels: building.levels.map((level) => (level.id === levelId ? change(level) : level)),
          },
    ),
  };
}

function ToolButton({
  label,
  caption = label,
  icon: Icon,
  active,
  disabled,
  onPress,
}: {
  label: string;
  caption?: string;
  icon: LucideIcon;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  const color = disabled ? theme.muted : active ? theme.onPrimary : theme.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: Boolean(active), disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'h-14 min-w-16 items-center justify-center gap-0.5 rounded-lg px-1',
        active && 'bg-primary',
      )}
    >
      <Icon size={20} color={color} />
      <Text numberOfLines={1} maxFontSizeMultiplier={1.2} className="text-xs" style={{ color }}>
        {caption}
      </Text>
    </Pressable>
  );
}

export default function Editor() {
  const theme = useTheme();
  const { width, height } = useWindowDimensions();
  const twoPane = width >= 700;
  const draft = useDraft();
  const classes = useApi(['classes'], '/api/classes', ClassListResponse);
  const map = useApi(['map-editor'], '/api/plan', MapResponse);
  const versions = useApi(['plan-versions'], '/api/plan/versions', PlanVersionsResponse);

  const [buildingId, setBuildingId] = useState('main');
  const [levelId, setLevelId] = useState('main-1f');
  const [tool, setTool] = useState<Tool>('select');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [layers, setLayers] = useState<Layers>(ALL_LAYERS);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dragBefore, setDragBefore] = useState<FloorPlan | null>(null);
  const [polyPoints, setPolyPoints] = useState<Point[]>([]);
  const [rectPreview, setRectPreview] = useState<Point[] | null>(null);
  const [scalePoints, setScalePoints] = useState<Point[]>([]);
  const [scaleMeters, setScaleMeters] = useState('');
  const [panel, setPanel] = useState<'layers' | 'props' | 'versions' | 'legend' | 'arrange' | null>(
    null,
  );
  const [multiIds, setMultiIds] = useState<string[]>([]);
  const [locks, setLocks] = useState({ rooms: false, structure: false, labels: false });
  const [clip, setClip] = useState<PlanClip | null>(null);
  const [wallPreview, setWallPreview] = useState<Wall | null>(null);
  const [labelAt, setLabelAt] = useState<Point | null>(null);
  const [labelText, setLabelText] = useState('');
  const [pinAt, setPinAt] = useState<Point | null>(null);
  const [pinKind, setPinKind] = useState<PinKind>('hazard');
  const [pinLabel, setPinLabel] = useState('');
  const [issues, setIssues] = useState<PublishIssue[]>([]);
  const [warnings, setWarnings] = useState<PublishIssue[]>([]);
  const [restoreId, setRestoreId] = useState<string | null>(null);
  const [deleteBuilding, setDeleteBuilding] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void ScreenOrientation.unlockAsync();
      return () => {
        void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
      };
    }, []),
  );

  const plan = draft.plan;
  const building: Building | undefined =
    plan?.buildings.find((item) => item.id === buildingId) ?? plan?.buildings[0];
  const level: Level | undefined =
    building?.levels.find((item) => item.id === levelId) ?? building?.levels[0];
  const room = level?.rooms.find((item) => item.id === selectedId);
  const readOnly = !draft.canEdit;

  const publish = useSend(
    (acceptWarnings: boolean) =>
      draft
        .flush()
        .then(() =>
          api('/api/plan/publish', PublishResult, { method: 'POST', body: { acceptWarnings } }),
        ),
    {
      onDone: (result) => {
        if (result.published) {
          toast.success('Plan published');
          setWarnings([]);
          setIssues([]);
        } else {
          setIssues(result.blocking);
          setWarnings(result.blocking.length === 0 ? result.warnings : []);
        }
      },
    },
  );
  const restore = useSend(
    (id: string) => api(`/api/plan/versions/${id}/restore`, OkResponse, { method: 'POST' }),
    {
      success: 'Copied into the draft',
      onDone: () => {
        setRestoreId(null);
        setPanel(null);
        void draft.reload();
      },
    },
  );
  const addPin = useSend(
    () =>
      api('/api/pins', z.object({ id: z.string() }), {
        method: 'POST',
        body: {
          kind: pinKind,
          label: pinLabel || PIN_LABELS[pinKind],
          buildingId: building?.id,
          levelId: level?.id,
          ...pinAt,
        },
      }),
    {
      success: 'Pin added',
      onDone: () => {
        setPinAt(null);
        setPinLabel('');
      },
    },
  );
  const removePin = useSend((id: string) =>
    api(`/api/pins/${id}`, OkResponse, { method: 'DELETE' }),
  );

  if (draft.error) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Edit plan' }} />
        <ErrorState error={draft.error} onRetry={() => void draft.reload()} />
      </Screen>
    );
  }
  if (!plan || !building || !level) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Edit plan' }} />
        <Loading />
      </Screen>
    );
  }

  const updateLevel = (change: (value: Level) => Level) =>
    draft.commit(replaceLevel(plan, building.id, level.id, change));
  const previewLevel = (change: (value: Level) => Level) =>
    draft.preview(replaceLevel(plan, building.id, level.id, change));
  const updateRoom = (id: string, change: Partial<Room>) =>
    updateLevel((value) => ({
      ...value,
      rooms: value.rooms.map((item) => (item.id === id ? { ...item, ...change } : item)),
    }));

  function hitItem(point: Point) {
    const near = (item: { x: number; y: number }) => distance(item, point) < 1.2;
    const inside = (item: { x: number; y: number; width: number; height: number }) =>
      point.x >= item.x &&
      point.x <= item.x + item.width &&
      point.y >= item.y &&
      point.y <= item.y + item.height;
    if (!locks.structure) {
      const door = level!.doors.find(near);
      if (door) return { list: 'doors' as const, item: door };
      const window = level!.windows.find(near);
      if (window) return { list: 'windows' as const, item: window };
      const exit = level!.exits.find(near);
      if (exit) return { list: 'exits' as const, item: exit };
      const stair = level!.stairs.find(inside);
      if (stair) return { list: 'stairs' as const, item: stair };
      const elevator = level!.elevators.find(inside);
      if (elevator) return { list: 'elevators' as const, item: elevator };
    }
    if (!locks.labels) {
      const label = level!.labels.find(near);
      if (label) return { list: 'labels' as const, item: label };
    }
    return null;
  }

  function hitWall(point: Point) {
    if (locks.structure) return null;
    return (
      level!.walls.find(
        (wall) =>
          distanceToSegment(point, { x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }) < 1,
      ) ?? null
    );
  }

  function hitRoom(point: Point) {
    return locks.rooms ? null : findRoomAt(level!.rooms, point);
  }

  function tap(raw: Point) {
    if (readOnly) return;
    const point = snapPoint(raw);
    switch (tool) {
      case 'select': {
        const item = hitItem(raw)?.item ?? hitWall(raw);
        if (item) {
          setSelectedId(item.id);
          if (!twoPane) setPanel('props');
          return;
        }
        const pin = layers.pins ? pins.find((item) => distance(item, raw) < PIN_TAP_METERS) : null;
        if (pin) {
          setSelectedId(pin.id);
          if (!twoPane) setPanel('props');
          return;
        }
        const found = hitRoom(raw);
        setSelectedId(found?.id ?? null);
        if (found && !twoPane) setPanel('props');
        return;
      }
      case 'multi': {
        const found = hitRoom(raw);
        if (found) {
          setMultiIds((old) =>
            old.includes(found.id) ? old.filter((id) => id !== found.id) : [...old, found.id],
          );
        }
        return;
      }
      case 'window':
        updateLevel((value) => ({
          ...value,
          windows: [...value.windows, { id: uid(), ...point, rotation: 0, width: 1.5 }],
        }));
        return;
      case 'elevator':
        updateLevel((value) => ({
          ...value,
          elevators: [...value.elevators, { id: uid(), ...point, width: 3, height: 3 }],
        }));
        return;
      case 'poly':
        setPolyPoints((old) => [...old, point]);
        return;
      case 'door':
        updateLevel((value) => ({
          ...value,
          doors: [...value.doors, { id: uid(), ...point, rotation: 0, width: 1 }],
        }));
        return;
      case 'stairs':
        updateLevel((value) => ({
          ...value,
          stairs: [...value.stairs, { id: uid(), ...point, width: 3, height: 3 }],
        }));
        return;
      case 'exit':
        updateLevel((value) => ({
          ...value,
          exits: [...value.exits, { id: uid(), ...point }],
        }));
        return;
      case 'label':
        setLabelAt(point);
        return;
      case 'pin':
        setPinAt(point);
        return;
      case 'bg-scale':
        setScalePoints((old) => (old.length >= 2 ? [raw] : [...old, raw]));
        return;
      default:
    }
  }

  function dragStart(raw: Point) {
    if (readOnly) return;
    const point = snapPoint(raw);
    setDragBefore(plan);
    if (tool === 'rect') {
      setDrag({ kind: 'draw', start: point });
      return;
    }
    if (tool === 'wall') {
      setDrag({ kind: 'wall-draw', start: point });
      return;
    }
    if (tool === 'bg-move' && level!.background) {
      setDrag({
        kind: 'background',
        start: raw,
        x: level!.background.offsetX,
        y: level!.background.offsetY,
      });
      return;
    }
    if (tool !== 'select') return;
    if (room && !locks.rooms) {
      const index = room.polygon.findIndex((vertex) => distance(vertex, raw) < 1.2);
      if (index >= 0) {
        setDrag({ kind: 'vertex', roomId: room.id, index, original: room.polygon });
        return;
      }
    }
    const item = hitItem(raw);
    if (item) {
      setSelectedId(item.item.id);
      setDrag({
        kind: 'item',
        list: item.list,
        id: item.item.id,
        start: raw,
        x: item.item.x,
        y: item.item.y,
      });
      return;
    }
    const wall = hitWall(raw);
    if (wall) {
      setSelectedId(wall.id);
      setDrag({ kind: 'wall', id: wall.id, start: point, original: wall });
      return;
    }
    const found = hitRoom(raw);
    if (found) {
      setSelectedId(found.id);
      setDrag({ kind: 'move', roomId: found.id, start: point, original: found.polygon });
    }
  }

  function dragMove(raw: Point) {
    if (!drag) return;
    const point = snapPoint(raw);
    if (drag.kind === 'draw') {
      setRectPreview(rectangle(drag.start, point));
    } else if (drag.kind === 'wall-draw') {
      setWallPreview({
        id: 'preview',
        x1: drag.start.x,
        y1: drag.start.y,
        x2: point.x,
        y2: point.y,
      });
    } else if (drag.kind === 'wall') {
      const dx = point.x - drag.start.x;
      const dy = point.y - drag.start.y;
      const { original } = drag;
      previewLevel((value) => ({
        ...value,
        walls: value.walls.map((item) =>
          item.id === drag.id
            ? {
                ...item,
                x1: original.x1 + dx,
                y1: original.y1 + dy,
                x2: original.x2 + dx,
                y2: original.y2 + dy,
              }
            : item,
        ),
      }));
    } else if (drag.kind === 'move') {
      const dx = point.x - drag.start.x;
      const dy = point.y - drag.start.y;
      previewLevel((value) => ({
        ...value,
        rooms: value.rooms.map((item) =>
          item.id === drag.roomId
            ? { ...item, polygon: drag.original.map((p) => ({ x: p.x + dx, y: p.y + dy })) }
            : item,
        ),
      }));
    } else if (drag.kind === 'vertex') {
      const polygon = drag.original.map((p) => ({ ...p }));
      polygon[drag.index] = point;
      if (isAxisRectangle(drag.original)) {
        const previous = (drag.index + 3) % 4;
        const next = (drag.index + 1) % 4;
        const old = drag.original[drag.index]!;
        for (const i of [previous, next]) {
          if (drag.original[i]!.x === old.x) polygon[i]!.x = point.x;
          if (drag.original[i]!.y === old.y) polygon[i]!.y = point.y;
        }
      }
      previewLevel((value) => ({
        ...value,
        rooms: value.rooms.map((item) => (item.id === drag.roomId ? { ...item, polygon } : item)),
      }));
    } else if (drag.kind === 'item') {
      const x = snapPoint({ x: drag.x + raw.x - drag.start.x, y: 0 }).x;
      const y = snapPoint({ x: 0, y: drag.y + raw.y - drag.start.y }).y;
      previewLevel((value) => ({
        ...value,
        [drag.list]: (value[drag.list] as { id: string }[]).map((item) =>
          item.id === drag.id ? { ...item, x, y } : item,
        ),
      }));
    } else if (level!.background) {
      const background = {
        ...level!.background,
        offsetX: drag.x + raw.x - drag.start.x,
        offsetY: drag.y + raw.y - drag.start.y,
      };
      previewLevel((value) => ({ ...value, background }));
    }
  }

  function dragEnd() {
    if (drag?.kind === 'draw' && rectPreview) {
      const bounds = polygonBounds(rectPreview);
      if (bounds.maxX - bounds.minX >= 1 && bounds.maxY - bounds.minY >= 1) {
        const id = uid();
        updateLevel((value) => ({
          ...value,
          rooms: [
            ...value.rooms,
            {
              id,
              name: '',
              type: 'classroom',
              color: ROOM_COLORS.classroom,
              polygon: rectPreview,
            },
          ],
        }));
        setSelectedId(id);
        setTool('select');
        setPanel('props');
      }
      setRectPreview(null);
    } else if (drag?.kind === 'wall-draw') {
      const wall = wallPreview;
      if (wall && distance({ x: wall.x1, y: wall.y1 }, { x: wall.x2, y: wall.y2 }) >= 0.5) {
        updateLevel((value) => ({ ...value, walls: [...value.walls, { ...wall, id: uid() }] }));
      }
      setWallPreview(null);
    } else if (drag && dragBefore && draft.plan) {
      draft.commit(draft.plan, dragBefore);
    }
    setDrag(null);
    setDragBefore(null);
  }

  function finishPolygon() {
    if (!isValidPolygon(polyPoints)) {
      toast.error('That shape crosses itself or needs at least 3 points.');
      return;
    }
    const id = uid();
    updateLevel((value) => ({
      ...value,
      rooms: [
        ...value.rooms,
        { id, name: '', type: 'classroom', color: ROOM_COLORS.classroom, polygon: polyPoints },
      ],
    }));
    setPolyPoints([]);
    setSelectedId(id);
    setTool('select');
    setPanel('props');
  }

  function deleteSelected() {
    updateLevel((value) => ({
      ...value,
      rooms: value.rooms.filter((item) => item.id !== selectedId),
      doors: value.doors.filter((item) => item.id !== selectedId),
      windows: value.windows.filter((item) => item.id !== selectedId),
      walls: value.walls.filter((item) => item.id !== selectedId),
      stairs: value.stairs.filter((item) => item.id !== selectedId),
      elevators: value.elevators.filter((item) => item.id !== selectedId),
      exits: value.exits.filter((item) => item.id !== selectedId),
      labels: value.labels.filter((item) => item.id !== selectedId),
    }));
    setSelectedId(null);
    setPanel(null);
  }

  function selectedClip(): PlanClip | null {
    if (!selectedId) return null;
    const value = level!;
    const found = <T extends { id: string }>(list: T[]) =>
      list.find((item) => item.id === selectedId);
    const roomItem = found(value.rooms);
    if (roomItem) return { list: 'rooms', item: roomItem };
    const door = found(value.doors);
    if (door) return { list: 'doors', item: door };
    const window = found(value.windows);
    if (window) return { list: 'windows', item: window };
    const wall = found(value.walls);
    if (wall) return { list: 'walls', item: wall };
    const stair = found(value.stairs);
    if (stair) return { list: 'stairs', item: stair };
    const elevator = found(value.elevators);
    if (elevator) return { list: 'elevators', item: elevator };
    const exit = found(value.exits);
    if (exit) return { list: 'exits', item: exit };
    const label = found(value.labels);
    return label ? { list: 'labels', item: label } : null;
  }

  function rotateSelected(degrees: number) {
    const current = selectedClip();
    if (!current) return;
    updateLevel((value) => {
      if (current.list === 'rooms') {
        const polygon = rotatePolygon(current.item.polygon, degrees);
        return {
          ...value,
          rooms: value.rooms.map((item) =>
            item.id === current.item.id ? { ...item, polygon } : item,
          ),
        };
      }
      if (current.list === 'walls') {
        const wall = rotateWall(current.item, degrees);
        return {
          ...value,
          walls: value.walls.map((item) => (item.id === wall.id ? wall : item)),
        };
      }
      if (current.list === 'doors') {
        return {
          ...value,
          doors: value.doors.map((item) =>
            item.id === current.item.id ? { ...item, rotation: item.rotation + degrees } : item,
          ),
        };
      }
      if (current.list === 'windows') {
        return {
          ...value,
          windows: value.windows.map((item) =>
            item.id === current.item.id ? { ...item, rotation: item.rotation + degrees } : item,
          ),
        };
      }
      return value;
    });
  }

  function placeCopy(source: PlanClip) {
    const id = uid();
    updateLevel((value) => pasteClip(value, source, id));
    setSelectedId(id);
  }

  function arrange(change: (rooms: Room[]) => Room[]) {
    updateLevel((value) => ({ ...value, rooms: change(value.rooms) }));
    setPanel(null);
  }

  async function importBackground() {
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return;
    try {
      const blob = await (await fetch(asset.uri)).blob();
      const contentType = asset.mimeType ?? blob.type ?? 'image/jpeg';
      const upload = await api('/api/plan/uploads', UploadUrlResponse, {
        method: 'POST',
        body: {
          fileName: asset.fileName ?? 'plan.jpg',
          contentType,
          size: blob.size,
        },
      });
      const put = await fetch(upload.url, {
        method: 'PUT',
        headers: { 'Content-Type': contentType },
        body: blob,
      });
      if (!put.ok) throw new Error('The photo couldn’t be uploaded.');
      draft.setBackgrounds((old) => ({ ...old, [upload.key]: asset.uri }));
      updateLevel((value) => ({
        ...value,
        background: {
          key: upload.key,
          opacity: 0.5,
          offsetX: 0,
          offsetY: 0,
          metersPerPixel: 40 / asset.width,
          widthPx: asset.width,
          heightPx: asset.height,
        },
      }));
      toast.success('Photo added');
    } catch (failure) {
      toast.error(errorMessage(failure));
    }
  }

  function applyScale() {
    const background = level!.background;
    const [a, b] = scalePoints;
    if (!background || !a || !b) return;
    const pixelsApart = distance(a, b) / background.metersPerPixel;
    const meters = scaleFromTwoPoints(
      { x: 0, y: 0 },
      { x: pixelsApart, y: 0 },
      Number(scaleMeters),
    );
    updateLevel((value) => ({
      ...value,
      background: { ...background, metersPerPixel: meters },
    }));
    setScalePoints([]);
    setScaleMeters('');
    setTool('select');
  }

  function setPlanBuildings(buildings: Building[]) {
    draft.commit({ ...plan!, buildings });
  }

  function moveLevel(index: number, by: number) {
    const levels = [...building!.levels];
    const [item] = levels.splice(index, 1);
    levels.splice(index + by, 0, item!);
    setPlanBuildings(
      plan!.buildings.map((value) => (value.id === building!.id ? { ...value, levels } : value)),
    );
  }

  const pins: CanvasPin[] = (map.data?.pins ?? [])
    .filter((pin) => pin.levelId === level.id)
    .map((pin) => ({ ...pin }));
  const selectedPin = pins.find((pin) => pin.id === selectedId);

  const lockHolder = draft.lock?.holderName;
  const saveLabel = {
    saved: 'Saved',
    saving: 'Saving…',
    offline: 'Offline · saved on this phone',
  }[draft.save];

  const layersPanel = (
    <>
      <Text className="font-bold">Layers</Text>
      {(Object.keys(ALL_LAYERS) as (keyof Layers)[]).map((key) => (
        <Button
          key={key}
          variant={layers[key] ? 'default' : 'outline'}
          onPress={() => setLayers((old) => ({ ...old, [key]: !old[key] }))}
        >
          <Text className="capitalize">
            {key}: {layers[key] ? 'shown' : 'hidden'}
          </Text>
        </Button>
      ))}
      <Text className="font-bold">Locks</Text>
      {(Object.keys(locks) as (keyof typeof locks)[]).map((key) => (
        <Button
          key={key}
          variant={locks[key] ? 'default' : 'outline'}
          onPress={() => setLocks((old) => ({ ...old, [key]: !old[key] }))}
        >
          <Text className="capitalize">
            {key}: {locks[key] ? 'locked' : 'unlocked'}
          </Text>
        </Button>
      ))}
      <Text className="font-bold">Background</Text>
      <Button variant="outline" disabled={readOnly} onPress={() => void importBackground()}>
        <Text>Import photo</Text>
      </Button>
      {level.background ? (
        <>
          <View className="flex-row items-center gap-2">
            <Button
              variant="outline"
              onPress={() =>
                updateLevel((value) => ({
                  ...value,
                  background: {
                    ...value.background!,
                    opacity: Math.max(0.1, value.background!.opacity - 0.1),
                  },
                }))
              }
            >
              <Text>−</Text>
            </Button>
            <Text className="flex-1 text-center">
              Opacity {Math.round(level.background.opacity * 100)}%
            </Text>
            <Button
              variant="outline"
              onPress={() =>
                updateLevel((value) => ({
                  ...value,
                  background: {
                    ...value.background!,
                    opacity: Math.min(1, value.background!.opacity + 0.1),
                  },
                }))
              }
            >
              <Text>+</Text>
            </Button>
          </View>
          <Button
            variant="outline"
            onPress={() => {
              setTool('bg-move');
              setPanel(null);
            }}
          >
            <Text>Drag to position</Text>
          </Button>
          <Button
            variant="outline"
            onPress={() => {
              setTool('bg-scale');
              setScalePoints([]);
              setPanel(null);
            }}
          >
            <Text>Set scale</Text>
          </Button>
        </>
      ) : null}
      <Text className="font-bold">{building.name}</Text>
      <Field
        label="Building name"
        value={building.name}
        onChangeText={(name) =>
          setPlanBuildings(
            plan.buildings.map((value) => (value.id === building.id ? { ...value, name } : value)),
          )
        }
      />
      <Field
        label="Level name"
        value={level.name}
        onChangeText={(name) =>
          draft.commit(replaceLevel(plan, building.id, level.id, (value) => ({ ...value, name })))
        }
      />
      {building.levels.map((item, index) => (
        <View key={item.id} className="flex-row items-center gap-2">
          <Text className="flex-1">{item.name}</Text>
          <Button
            variant="outline"
            size="icon"
            disabled={index === 0 || readOnly}
            onPress={() => moveLevel(index, -1)}
            accessibilityLabel={`Move ${item.name} up`}
          >
            <Text>↑</Text>
          </Button>
          <Button
            variant="outline"
            size="icon"
            disabled={index === building.levels.length - 1 || readOnly}
            onPress={() => moveLevel(index, 1)}
            accessibilityLabel={`Move ${item.name} down`}
          >
            <Text>↓</Text>
          </Button>
        </View>
      ))}
      <Button
        variant="outline"
        disabled={readOnly}
        onPress={() => {
          const id = uid();
          setPlanBuildings(
            plan.buildings.map((value) =>
              value.id === building.id
                ? {
                    ...value,
                    levels: [
                      ...value.levels,
                      {
                        id,
                        name: `Level ${value.levels.length + 1}`,
                        rooms: [],
                        doors: [],
                        windows: [],
                        walls: [],
                        elevators: [],
                        stairs: [],
                        exits: [],
                        labels: [],
                        background: null,
                      },
                    ],
                  }
                : value,
            ),
          );
          setLevelId(id);
        }}
      >
        <Text>+ Level</Text>
      </Button>
      <Button
        variant="outline"
        disabled={readOnly}
        onPress={() => {
          const id = uid();
          const levelKey = uid();
          setPlanBuildings([
            ...plan.buildings,
            {
              id,
              name: 'New building',
              levels: [
                {
                  id: levelKey,
                  name: '1F',
                  rooms: [],
                  doors: [],
                  windows: [],
                  walls: [],
                  elevators: [],
                  stairs: [],
                  exits: [],
                  labels: [],
                  background: null,
                },
              ],
            },
          ]);
          setBuildingId(id);
          setLevelId(levelKey);
        }}
      >
        <Text>+ Building</Text>
      </Button>
      <Button
        variant="destructive"
        disabled={readOnly || plan.buildings.length <= 1}
        onPress={() => {
          setPanel(null);
          setDeleteBuilding(true);
        }}
      >
        <Text>Delete this building</Text>
      </Button>
    </>
  );

  const selection = selectedClip();
  const rotatable =
    selection?.list === 'rooms' ||
    selection?.list === 'walls' ||
    selection?.list === 'doors' ||
    selection?.list === 'windows';
  const pasteButton = clip ? (
    <Button variant="outline" onPress={() => placeCopy(clip)}>
      <Text>Paste here</Text>
    </Button>
  ) : null;
  const itemActions = selection ? (
    <>
      {rotatable ? (
        <View className="flex-row gap-2">
          <Button className="flex-1" variant="outline" onPress={() => rotateSelected(-ROTATE_STEP)}>
            <Text>Turn left</Text>
          </Button>
          <Button className="flex-1" variant="outline" onPress={() => rotateSelected(ROTATE_STEP)}>
            <Text>Turn right</Text>
          </Button>
        </View>
      ) : null}
      <View className="flex-row gap-2">
        <Button className="flex-1" variant="outline" onPress={() => placeCopy(selection)}>
          <Text>Duplicate</Text>
        </Button>
        <Button
          className="flex-1"
          variant="outline"
          onPress={() => {
            setClip(selection);
            toast.success('Copied');
          }}
        >
          <Text>Copy</Text>
        </Button>
      </View>
      {pasteButton}
    </>
  ) : null;

  const propsPanel = room ? (
    <>
      <Field
        label="Name"
        value={room.name}
        onChangeText={(name) => updateRoom(room.id, { name })}
      />
      <Text className="font-semibold">Type</Text>
      <FilterRow
        options={ROOM_TYPES.map((value) => ({ value, label: ROOM_TYPE_LABELS[value] }))}
        value={room.type}
        onChange={(type: RoomType) => updateRoom(room.id, { type, color: ROOM_COLORS[type] })}
      />
      <Text className="font-semibold">Color</Text>
      <View className="flex-row flex-wrap gap-2">
        {Object.values(ROOM_COLORS).map((color) => (
          <Pressable
            key={color}
            accessibilityRole="button"
            accessibilityLabel={`Color ${color}`}
            onPress={() => updateRoom(room.id, { color })}
            className="h-12 w-12 rounded-lg"
            style={{
              backgroundColor: color,
              borderWidth: room.color === color ? 3 : 0,
              borderColor: theme.text,
            }}
          />
        ))}
      </View>
      <Field
        label="Capacity"
        keyboardType="number-pad"
        value={room.capacity === undefined ? '' : String(room.capacity)}
        onChangeText={(value) => {
          const capacity = Number(value);
          updateRoom(room.id, {
            capacity: value && Number.isInteger(capacity) ? capacity : undefined,
          });
        }}
      />
      <Text className="font-semibold">Home-room class</Text>
      <FilterRow
        options={[
          { value: 'none', label: 'None' },
          ...(classes.data?.classes ?? []).map((item) => ({ value: item.id, label: item.name })),
        ]}
        value={room.homeClassId ?? 'none'}
        onChange={(value) =>
          updateRoom(room.id, { homeClassId: value === 'none' ? undefined : value })
        }
      />
      {itemActions}
      <Button variant="destructive" onPress={deleteSelected}>
        <Text>Delete room</Text>
      </Button>
    </>
  ) : selectedId && selectedPin ? (
    <>
      <Text className="font-bold">{selectedPin.label}</Text>
      <Button
        variant="destructive"
        onPress={() => {
          removePin.mutate(selectedId);
          setSelectedId(null);
          setPanel(null);
        }}
      >
        <Text>Remove pin</Text>
      </Button>
    </>
  ) : selectedId ? (
    <>
      {itemActions}
      <Button variant="destructive" onPress={deleteSelected}>
        <Text>Delete</Text>
      </Button>
    </>
  ) : (
    <>
      <Text className="text-muted-foreground">Tap a room to see its properties.</Text>
      {pasteButton}
    </>
  );

  const switcher = (
    <LevelSwitcher
      plan={plan}
      buildingId={building.id}
      levelId={level.id}
      onChange={(nextBuilding, nextLevel) => {
        setBuildingId(nextBuilding);
        setLevelId(nextLevel);
        setSelectedId(null);
        setPolyPoints([]);
        setMultiIds([]);
      }}
    />
  );

  const selectedSpot: Point | null = !selection
    ? null
    : selection.list === 'rooms'
      ? null
      : selection.list === 'walls'
        ? {
            x: (selection.item.x1 + selection.item.x2) / 2,
            y: (selection.item.y1 + selection.item.y2) / 2,
          }
        : selection.item;

  const canvas = (
    <FloorCanvas
      level={level}
      backgroundUrl={level.background ? draft.backgrounds[level.background.key] : undefined}
      pins={pins}
      layers={layers}
      grid
      drawing={
        !readOnly && (tool === 'rect' || tool === 'wall' || tool === 'select' || tool === 'bg-move')
      }
      selectedRoomIds={tool === 'multi' ? multiIds : selectedId ? [selectedId] : []}
      onTap={tap}
      onDragStart={dragStart}
      onDragMove={dragMove}
      onDragEnd={dragEnd}
      overlay={(X, Y) => (
        <>
          {rectPreview ? (
            <Rect
              x={Math.min(X(rectPreview[0]!.x), X(rectPreview[2]!.x))}
              y={Math.min(Y(rectPreview[0]!.y), Y(rectPreview[2]!.y))}
              width={Math.abs(X(rectPreview[2]!.x) - X(rectPreview[0]!.x))}
              height={Math.abs(Y(rectPreview[2]!.y) - Y(rectPreview[0]!.y))}
              fill={theme.red}
              fillOpacity={0.2}
              stroke={theme.red}
            />
          ) : null}
          {wallPreview ? (
            <Line
              x1={X(wallPreview.x1)}
              y1={Y(wallPreview.y1)}
              x2={X(wallPreview.x2)}
              y2={Y(wallPreview.y2)}
              stroke={theme.red}
              strokeWidth={3}
            />
          ) : null}
          {selectedSpot && tool === 'select' ? (
            <Circle
              cx={X(selectedSpot.x)}
              cy={Y(selectedSpot.y)}
              r={14}
              fill="none"
              stroke={theme.red}
              strokeWidth={3}
            />
          ) : null}
          {polyPoints.length > 1 ? (
            <Polygon
              points={polyPoints.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')}
              fill={theme.red}
              fillOpacity={0.15}
              stroke={theme.red}
            />
          ) : null}
          {polyPoints.map((p, i) => (
            <Circle key={i} cx={X(p.x)} cy={Y(p.y)} r={5} fill={theme.red} />
          ))}
          {scalePoints.map((p, i) => (
            <Circle key={i} cx={X(p.x)} cy={Y(p.y)} r={6} fill={theme.drill} />
          ))}
          {room && tool === 'select'
            ? room.polygon.map((p, i) => (
                <Circle
                  key={i}
                  cx={X(p.x)}
                  cy={Y(p.y)}
                  r={7}
                  fill="#FFFFFF"
                  stroke={theme.red}
                  strokeWidth={2}
                />
              ))
            : null}
        </>
      )}
    />
  );

  return (
    <Screen edges={height > 500 ? ['left', 'right', 'bottom'] : ['top', 'left', 'right', 'bottom']}>
      <Stack.Screen
        options={{
          title: 'Edit plan',
          headerShown: height > 500,
        }}
      />
      <View className="gap-1 px-3 py-2">
        <View className="flex-row items-center gap-2">
          <Text className="rounded bg-secondary px-2 py-1 text-xs font-bold">Draft</Text>
          <Text className="flex-1 text-sm text-muted-foreground">{saveLabel}</Text>
          <Button
            size="sm"
            disabled={readOnly || publish.isPending}
            onPress={() => publish.mutate(false)}
          >
            <Text>Publish</Text>
          </Button>
        </View>
        {twoPane ? null : switcher}
        {readOnly && draft.lock ? (
          <View className="gap-2 rounded-lg bg-card p-3">
            <Text className="font-semibold">
              {lockHolder ? `${lockHolder} is editing.` : 'Someone else is editing.'}
              {draft.lock.canTakeOver ? ' Take over?' : ' You can look, not change.'}
            </Text>
            {draft.lock.canTakeOver ? (
              <Button onPress={() => void draft.acquire(true).then(() => draft.reload())}>
                <Text>Take over</Text>
              </Button>
            ) : null}
          </View>
        ) : null}
      </View>

      <View className="flex-1 flex-row">
        {twoPane ? (
          <View className="border-r border-border" style={{ width: 220 }}>
            <ScrollView contentContainerClassName="gap-2 p-3">
              {switcher}
              {layersPanel}
            </ScrollView>
          </View>
        ) : null}
        <View className="flex-1">{canvas}</View>
        {twoPane ? (
          <View className="border-l border-border" style={{ width: 240 }}>
            <ScrollView contentContainerClassName="gap-2 p-3">{propsPanel}</ScrollView>
          </View>
        ) : null}
      </View>

      {tool === 'poly' && polyPoints.length > 0 ? (
        <View className="flex-row gap-2 px-3 pt-2">
          <Button className="flex-1" variant="outline" onPress={() => setPolyPoints([])}>
            <Text>Clear</Text>
          </Button>
          <Button className="flex-1" onPress={finishPolygon}>
            <Text>Done</Text>
          </Button>
        </View>
      ) : null}
      {tool === 'bg-scale' ? (
        <View className="gap-2 px-3 pt-2">
          <Text className="font-semibold">
            {scalePoints.length < 2
              ? 'Tap two points on the photo.'
              : 'How far apart are they in real life?'}
          </Text>
          {scalePoints.length === 2 ? (
            <View className="flex-row gap-2">
              <View className="flex-1">
                <Field
                  label="Length in meters"
                  keyboardType="decimal-pad"
                  value={scaleMeters}
                  onChangeText={setScaleMeters}
                />
              </View>
              <Button
                className="self-end"
                disabled={!(Number(scaleMeters) > 0)}
                onPress={applyScale}
              >
                <Text>Apply</Text>
              </Button>
            </View>
          ) : null}
        </View>
      ) : null}
      {tool === 'multi' ? (
        <View className="px-3 pt-2">
          <Button disabled={multiIds.length < 2} onPress={() => setPanel('arrange')}>
            <Text>
              {multiIds.length < 2 ? 'Tap two or more rooms' : `Arrange ${multiIds.length} rooms`}
            </Text>
          </Button>
        </View>
      ) : null}
      {tool === 'bg-move' ? (
        <View className="px-3 pt-2">
          <Button variant="outline" onPress={() => setTool('select')}>
            <Text>Done moving photo</Text>
          </Button>
        </View>
      ) : null}

      <ScrollView
        horizontal
        className="max-h-20 border-t border-border bg-card"
        contentContainerClassName="items-center gap-1 px-2 py-1"
        showsHorizontalScrollIndicator={false}
      >
        <ToolButton label="Undo" icon={Undo2} disabled={!draft.canUndo} onPress={draft.undo} />
        <ToolButton label="Redo" icon={Redo2} disabled={!draft.canRedo} onPress={draft.redo} />
        {TOOLS.map((item) => (
          <ToolButton
            key={item.id}
            label={item.label}
            caption={item.caption}
            icon={item.icon}
            active={tool === item.id}
            disabled={readOnly}
            onPress={() => {
              setTool(item.id);
              setPolyPoints([]);
              setMultiIds([]);
            }}
          />
        ))}
        {twoPane ? null : (
          <>
            <ToolButton label="Layers" icon={LayersIcon} onPress={() => setPanel('layers')} />
            <ToolButton label="Properties" icon={Settings2} onPress={() => setPanel('props')} />
          </>
        )}
        <ToolButton label="Legend" icon={Ruler} onPress={() => setPanel('legend')} />
        <ToolButton label="Versions" icon={ImageIcon} onPress={() => setPanel('versions')} />
      </ScrollView>

      <Sheet open={panel === 'layers'} onClose={() => setPanel(null)} title="Layers and levels">
        {layersPanel}
      </Sheet>
      <Sheet open={panel === 'props'} onClose={() => setPanel(null)} title="Properties">
        {propsPanel}
      </Sheet>
      <Sheet open={panel === 'arrange'} onClose={() => setPanel(null)} title="Arrange rooms">
        <Text className="font-semibold">Line up</Text>
        <View className="flex-row flex-wrap gap-2">
          {ALIGN_EDGES.map(({ edge, label }) => (
            <Button
              key={edge}
              className="grow"
              variant="outline"
              onPress={() => arrange((rooms) => alignRooms(rooms, multiIds, edge))}
            >
              <Text>{label}</Text>
            </Button>
          ))}
        </View>
        <Text className="font-semibold">Spacing</Text>
        {multiIds.length < 3 ? (
          <Text className="text-muted-foreground">Select three or more rooms to space them.</Text>
        ) : (
          DISTRIBUTE_AXES.map(({ axis, label }) => (
            <Button
              key={axis}
              variant="outline"
              onPress={() => arrange((rooms) => distributeRooms(rooms, multiIds, axis))}
            >
              <Text>{label}</Text>
            </Button>
          ))
        )}
      </Sheet>
      <LegendSheet open={panel === 'legend'} onClose={() => setPanel(null)} level={level} />
      <Sheet open={panel === 'versions'} onClose={() => setPanel(null)} title="Versions">
        {(versions.data?.versions ?? []).length === 0 ? (
          <Empty title="No versions yet" />
        ) : (
          versions.data?.versions.map((item) => (
            <View
              key={item.id}
              className="flex-row items-center gap-2 rounded-lg bg-background p-3"
            >
              <View className="flex-1">
                <Text className="font-semibold">
                  Version {item.number} · {item.status}
                </Text>
                {item.publishedAt ? (
                  <Text className="text-sm text-muted-foreground">
                    {formatDateTime(item.publishedAt)}
                    {item.publishedByName ? ` · ${item.publishedByName}` : ''}
                  </Text>
                ) : null}
              </View>
              {item.status === 'draft' ? null : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={readOnly}
                  onPress={() => setRestoreId(item.id)}
                >
                  <Text>Restore</Text>
                </Button>
              )}
            </View>
          ))
        )}
      </Sheet>

      <Sheet open={Boolean(labelAt)} onClose={() => setLabelAt(null)} title="Text label">
        <Field label="Text" value={labelText} onChangeText={setLabelText} maxLength={80} />
        <Button
          disabled={!labelText.trim()}
          onPress={() => {
            const at = labelAt!;
            updateLevel((value) => ({
              ...value,
              labels: [...value.labels, { id: uid(), ...at, text: labelText }],
            }));
            setLabelAt(null);
            setLabelText('');
          }}
        >
          <Text>Add label</Text>
        </Button>
      </Sheet>
      <Sheet open={Boolean(pinAt)} onClose={() => setPinAt(null)} title="Add pin">
        <FilterRow
          options={PIN_KINDS.filter((kind) => kind !== 'meetup').map((value) => ({
            value,
            label: PIN_LABELS[value],
          }))}
          value={pinKind}
          onChange={setPinKind}
        />
        <Field label="Label" value={pinLabel} onChangeText={setPinLabel} maxLength={60} />
        <Text className="text-sm text-muted-foreground">
          Pins go live right away. They don’t wait for Publish.
        </Text>
        <Button disabled={addPin.isPending} onPress={() => addPin.mutate(undefined)}>
          <Text>Add pin</Text>
        </Button>
      </Sheet>
      <Sheet open={issues.length > 0} onClose={() => setIssues([])} title="Can’t publish yet">
        {issues.map((issue, index) => (
          <Button
            key={index}
            variant="outline"
            className="h-auto py-2"
            onPress={() => {
              setBuildingId(issue.buildingId);
              setLevelId(issue.levelId);
              setSelectedId(issue.roomIds[0] ?? null);
              setIssues([]);
            }}
          >
            <Text>{issue.message}</Text>
          </Button>
        ))}
      </Sheet>
      <ConfirmSheet
        open={warnings.length > 0}
        title={warnings.map((warning) => warning.message).join(' ') + ' Publish anyway?'}
        confirmText="Publish anyway"
        busy={publish.isPending}
        onConfirm={() => publish.mutate(true)}
        onClose={() => setWarnings([])}
      />
      <ConfirmSheet
        open={deleteBuilding}
        title={`Delete ${building.name}?`}
        message="This removes all its levels and rooms from the draft. Undo brings them back."
        confirmText="Delete"
        destructive
        onConfirm={() => {
          const next = removeBuilding(plan, building.id);
          draft.commit(next);
          setBuildingId(next.buildings[0]!.id);
          setLevelId(next.buildings[0]!.levels[0]!.id);
          setSelectedId(null);
          setDeleteBuilding(false);
        }}
        onClose={() => setDeleteBuilding(false)}
      />
      <ConfirmSheet
        open={Boolean(restoreId)}
        title="Copy this version into the draft?"
        message="This replaces the current draft."
        confirmText="Restore"
        busy={restore.isPending}
        onConfirm={() => restoreId && restore.mutate(restoreId)}
        onClose={() => setRestoreId(null)}
      />
    </Screen>
  );
}
