/* eslint-disable react-hooks/refs, react-hooks/immutability -- the ref is only read in gesture callbacks; shared values are meant to change there */
import {
  fitRoomLabel,
  polygonBounds,
  polygonCentroid,
  type Level,
  type PinKind,
  type Point,
} from '@semblee/shared';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import Svg, {
  Circle,
  G,
  Image as SvgImage,
  Line,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { useTheme } from '@/lib/theme';

export type CanvasPin = {
  id: string;
  kind: PinKind | 'pending' | 'student';
  label: string;
  x: number;
  y: number;
};

export type Layers = {
  background: boolean;
  structure: boolean;
  rooms: boolean;
  labels: boolean;
  pins: boolean;
};

export const ALL_LAYERS: Layers = {
  background: true,
  structure: true,
  rooms: true,
  labels: true,
  pins: true,
};

const PIN_STYLE: Record<CanvasPin['kind'], { color: string; letter: string; dashed?: boolean }> = {
  safe_zone: { color: '#2E7D32', letter: 'S' },
  hazard: { color: '#D32F2F', letter: '!' },
  exit: { color: '#1565C0', letter: 'E' },
  assembly: { color: '#F9A825', letter: 'A' },
  meetup: { color: '#6A1B9A', letter: 'M' },
  pending: { color: '#6A1B9A', letter: '?', dashed: true },
  student: { color: '#37474F', letter: '•' },
};

export const PIN_LEGEND = PIN_STYLE;

type ViewTransform = { ox: number; oy: number; ppm: number };
const DEFAULT_FIT: ViewTransform = { ox: 0, oy: 0, ppm: 10 };
const MIN_PPM = 2;
const MAX_PPM = 120;
const GRID_METERS = 5;
const LABEL_MAX = 11;

function fitLevel(level: Level, width: number, height: number): ViewTransform {
  const points: Point[] = [
    ...level.rooms.flatMap((room) => room.polygon),
    ...level.exits,
    ...level.labels,
    ...level.walls.flatMap((wall) => [
      { x: wall.x1, y: wall.y1 },
      { x: wall.x2, y: wall.y2 },
    ]),
    ...[...level.stairs, ...level.elevators].flatMap((item) => [
      item,
      { x: item.x + item.width, y: item.y + item.height },
    ]),
  ];
  const bounds = points.length > 0 ? polygonBounds(points) : null;
  const minX = bounds?.minX ?? 0;
  const minY = bounds?.minY ?? 0;
  const spanX = Math.max((bounds?.maxX ?? 30) - minX, 10);
  const spanY = Math.max((bounds?.maxY ?? 30) - minY, 10);
  const ppm = Math.min(width / (spanX + 4), height / (spanY + 4));
  return {
    ppm,
    ox: (width - spanX * ppm) / 2 - minX * ppm,
    oy: (height - spanY * ppm) / 2 - minY * ppm,
  };
}

type Props = {
  level: Level;
  backgroundUrl?: string;
  pins?: CanvasPin[];
  layers?: Layers;
  grid?: boolean;
  selectedRoomIds?: string[];
  /** A one-finger drag draws instead of panning. */
  drawing?: boolean;
  onTap?: (point: Point) => void;
  onDragStart?: (point: Point) => void;
  onDragMove?: (point: Point) => void;
  onDragEnd?: () => void;
  overlay?: (toX: (x: number) => number, toY: (y: number) => number, ppm: number) => ReactNode;
};

/** The one renderer for the viewer and the editor. Plan coordinates are meters. */
export function FloorCanvas({
  level,
  backgroundUrl,
  pins = [],
  layers = ALL_LAYERS,
  grid = false,
  selectedRoomIds = [],
  drawing = false,
  onTap,
  onDragStart,
  onDragMove,
  onDragEnd,
  overlay,
}: Props) {
  const theme = useTheme();
  const [size, setSize] = useState({ width: 0, height: 0 });

  // The fit stays put while editing, so a room doesn't jump as it is drawn.
  const [stored, setStored] = useState<{ key: string; fit: ViewTransform } | null>(null);
  const key = `${level.id}:${size.width}`;
  let current = stored;
  if (size.width > 0 && stored?.key !== key) {
    current = { key, fit: fitLevel(level, size.width, size.height) };
    setStored(current);
  }
  const fit = current?.fit ?? DEFAULT_FIT;

  // A pan or pinch moves the picture while the fingers are down. When they lift, the move is
  // folded into the fit and everything is redrawn, so the whole plan stays drawable and sharp.
  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const gesturesDown = useSharedValue(0);
  const { width, height } = size;

  useEffect(() => {
    scale.set(1);
    tx.set(0);
    ty.set(0);
  }, [fit, scale, tx, ty]);

  const toWorld = useMemo(
    () =>
      (x: number, y: number): Point => ({ x: (x - fit.ox) / fit.ppm, y: (y - fit.oy) / fit.ppm }),
    [fit],
  );
  const foldMove = (s: number, dx: number, dy: number) => {
    setStored({
      key,
      fit: {
        ppm: fit.ppm * s,
        ox: width / 2 + (fit.ox - width / 2) * s + dx,
        oy: height / 2 + (fit.oy - height / 2) * s + dy,
      },
    });
  };

  // A gesture keeps the callbacks it started with, so they read the latest handlers from here.
  const handlers = useRef({ onTap, onDragStart, onDragMove, onDragEnd, toWorld, foldMove });
  useEffect(() => {
    handlers.current = { onTap, onDragStart, onDragMove, onDragEnd, toWorld, foldMove };
  });

  const tapJs = (x: number, y: number) => handlers.current.onTap?.(handlers.current.toWorld(x, y));
  const dragStartJs = (x: number, y: number) =>
    handlers.current.onDragStart?.(handlers.current.toWorld(x, y));
  const dragMoveJs = (x: number, y: number) =>
    handlers.current.onDragMove?.(handlers.current.toWorld(x, y));
  const dragEndJs = () => handlers.current.onDragEnd?.();
  const foldMoveJs = (s: number, dx: number, dy: number) => handlers.current.foldMove(s, dx, dy);

  const tap = Gesture.Tap().onEnd((event) => {
    scheduleOnRN(tapJs, event.x, event.y);
  });

  const minScale = MIN_PPM / fit.ppm;
  const maxScale = MAX_PPM / fit.ppm;
  const pinch = Gesture.Pinch()
    .onStart(() => {
      gesturesDown.value += 1;
      startScale.value = scale.value;
    })
    .onUpdate((event) => {
      scale.value = Math.min(maxScale, Math.max(minScale, startScale.value * event.scale));
    })
    .onEnd(() => {
      gesturesDown.value -= 1;
      if (gesturesDown.value === 0) scheduleOnRN(foldMoveJs, scale.value, tx.value, ty.value);
    });

  const pan = Gesture.Pan()
    .minPointers(drawing ? 2 : 1)
    .onStart(() => {
      gesturesDown.value += 1;
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((event) => {
      tx.value = startX.value + event.translationX;
      ty.value = startY.value + event.translationY;
    })
    .onEnd(() => {
      gesturesDown.value -= 1;
      if (gesturesDown.value === 0) scheduleOnRN(foldMoveJs, scale.value, tx.value, ty.value);
    });

  const draw = Gesture.Pan()
    .enabled(drawing)
    .maxPointers(1)
    .minDistance(4)
    .onStart((event) => {
      scheduleOnRN(dragStartJs, event.x, event.y);
    })
    .onUpdate((event) => {
      scheduleOnRN(dragMoveJs, event.x, event.y);
    })
    .onEnd(() => {
      scheduleOnRN(dragEndJs);
    });

  const gesture = Gesture.Simultaneous(pinch, pan, Gesture.Exclusive(draw, tap));

  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: scale.value }],
  }));

  const onLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    setSize({ width: w, height: h });
  };

  const X = (x: number) => fit.ox + x * fit.ppm;
  const Y = (y: number) => fit.oy + y * fit.ppm;
  const m = fit.ppm;
  const background = level.background;
  const fontSize = Math.max(10, Math.min(14, m * 1.1));

  const gridLines = [];
  if (grid && width > 0) {
    const firstX = Math.floor(-fit.ox / m / GRID_METERS) * GRID_METERS;
    const firstY = Math.floor(-fit.oy / m / GRID_METERS) * GRID_METERS;
    for (let v = firstX; X(v) <= width; v += GRID_METERS) {
      gridLines.push(
        <Line
          key={`v${v}`}
          x1={X(v)}
          x2={X(v)}
          y1={0}
          y2={height}
          stroke={theme.mapLine}
          strokeWidth={1}
        />,
      );
    }
    for (let v = firstY; Y(v) <= height; v += GRID_METERS) {
      gridLines.push(
        <Line
          key={`h${v}`}
          x1={0}
          x2={width}
          y1={Y(v)}
          y2={Y(v)}
          stroke={theme.mapLine}
          strokeWidth={1}
        />,
      );
    }
  }

  return (
    <View
      className="flex-1 overflow-hidden"
      style={{ backgroundColor: theme.mapBackground }}
      onLayout={onLayout}
      accessibilityLabel={`Floor plan of ${level.name}`}
    >
      <GestureDetector gesture={gesture}>
        <Animated.View style={[{ flex: 1 }, style]}>
          {width > 0 ? (
            <Svg width={width} height={height}>
              {gridLines}
              {layers.background && background && backgroundUrl ? (
                <SvgImage
                  href={{ uri: backgroundUrl }}
                  x={X(background.offsetX)}
                  y={Y(background.offsetY)}
                  width={(background.widthPx ?? 1000) * background.metersPerPixel * m}
                  height={(background.heightPx ?? 1000) * background.metersPerPixel * m}
                  opacity={background.opacity}
                />
              ) : null}
              {layers.rooms
                ? level.rooms.map((room) => {
                    const center = polygonCentroid(room.polygon);
                    const selected = selectedRoomIds.includes(room.id);
                    const bounds = polygonBounds(room.polygon);
                    const label = fitRoomLabel(
                      room.name,
                      (bounds.maxX - bounds.minX) * m,
                      (bounds.maxY - bounds.minY) * m,
                      LABEL_MAX,
                    );
                    return (
                      <G key={room.id}>
                        <Polygon
                          points={room.polygon.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')}
                          fill={room.color}
                          fillOpacity={0.55}
                          stroke={selected ? theme.red : theme.chipGray}
                          strokeWidth={selected ? 3 : 1}
                        />
                        <G
                          rotation={label.rotated ? -90 : 0}
                          originX={X(center.x)}
                          originY={Y(center.y)}
                        >
                          {label.lines.map((line, index) => (
                            <SvgText
                              key={index}
                              x={X(center.x)}
                              y={
                                Y(center.y) +
                                (index - (label.lines.length - 1) / 2) * label.fontSize * 1.15 +
                                label.fontSize * 0.35
                              }
                              fontSize={label.fontSize}
                              fontWeight="600"
                              fill={theme.text}
                              textAnchor="middle"
                            >
                              {line}
                            </SvgText>
                          ))}
                        </G>
                      </G>
                    );
                  })
                : null}
              {layers.structure ? (
                <>
                  {level.stairs.map((stair) => (
                    <Rect
                      key={stair.id}
                      x={X(stair.x)}
                      y={Y(stair.y)}
                      width={stair.width * m}
                      height={stair.height * m}
                      fill={theme.chipGray}
                      fillOpacity={0.5}
                      stroke={theme.text}
                    />
                  ))}
                  {level.walls.map((wall) => (
                    <Line
                      key={wall.id}
                      x1={X(wall.x1)}
                      y1={Y(wall.y1)}
                      x2={X(wall.x2)}
                      y2={Y(wall.y2)}
                      stroke={theme.text}
                      strokeWidth={3}
                      strokeLinecap="round"
                    />
                  ))}
                  {level.windows.map((item) => {
                    const half = (item.width / 2) * m;
                    const angle = (item.rotation * Math.PI) / 180;
                    return (
                      <Line
                        key={item.id}
                        x1={X(item.x) - Math.cos(angle) * half}
                        y1={Y(item.y) - Math.sin(angle) * half}
                        x2={X(item.x) + Math.cos(angle) * half}
                        y2={Y(item.y) + Math.sin(angle) * half}
                        stroke={theme.muted}
                        strokeWidth={4}
                        strokeDasharray="3 3"
                      />
                    );
                  })}
                  {level.elevators.map((item) => (
                    <G key={item.id}>
                      <Rect
                        x={X(item.x)}
                        y={Y(item.y)}
                        width={item.width * m}
                        height={item.height * m}
                        fill={theme.mapBackground}
                        stroke={theme.text}
                      />
                      <Line
                        x1={X(item.x)}
                        y1={Y(item.y)}
                        x2={X(item.x + item.width)}
                        y2={Y(item.y + item.height)}
                        stroke={theme.text}
                      />
                      <Line
                        x1={X(item.x + item.width)}
                        y1={Y(item.y)}
                        x2={X(item.x)}
                        y2={Y(item.y + item.height)}
                        stroke={theme.text}
                      />
                    </G>
                  ))}
                  {level.doors.map((door) => {
                    const half = (door.width / 2) * m;
                    const angle = (door.rotation * Math.PI) / 180;
                    return (
                      <Line
                        key={door.id}
                        x1={X(door.x) - Math.cos(angle) * half}
                        y1={Y(door.y) - Math.sin(angle) * half}
                        x2={X(door.x) + Math.cos(angle) * half}
                        y2={Y(door.y) + Math.sin(angle) * half}
                        stroke={theme.drill}
                        strokeWidth={4}
                      />
                    );
                  })}
                  {level.exits.map((exit) => (
                    <G key={exit.id}>
                      <Rect
                        x={X(exit.x) - 8}
                        y={Y(exit.y) - 8}
                        width={16}
                        height={16}
                        fill={theme.drill}
                        rx={3}
                      />
                      <SvgText
                        x={X(exit.x)}
                        y={Y(exit.y) + 4}
                        fontSize={11}
                        fontWeight="700"
                        fill="#FFFFFF"
                        textAnchor="middle"
                      >
                        E
                      </SvgText>
                    </G>
                  ))}
                </>
              ) : null}
              {layers.labels
                ? level.labels.map((label) => (
                    <SvgText
                      key={label.id}
                      x={X(label.x)}
                      y={Y(label.y)}
                      fontSize={fontSize}
                      fill={theme.muted}
                      textAnchor="middle"
                    >
                      {label.text}
                    </SvgText>
                  ))
                : null}
              {overlay?.(X, Y, m)}
              {layers.pins
                ? pins.map((pin) => {
                    const look = PIN_STYLE[pin.kind];
                    return (
                      <G key={pin.id}>
                        <Circle
                          cx={X(pin.x)}
                          cy={Y(pin.y)}
                          r={pin.kind === 'student' ? 8 : 15}
                          fill={look.dashed ? 'transparent' : look.color}
                          stroke={look.dashed ? look.color : '#FFFFFF'}
                          strokeWidth={2}
                          strokeDasharray={look.dashed ? '4 3' : undefined}
                        />
                        <SvgText
                          x={X(pin.x)}
                          y={Y(pin.y) + 5}
                          fontSize={14}
                          fontWeight="800"
                          fill={
                            look.dashed
                              ? look.color
                              : pin.kind === 'assembly'
                                ? '#1F1600'
                                : '#FFFFFF'
                          }
                          textAnchor="middle"
                        >
                          {pin.kind === 'student' ? '' : look.letter}
                        </SvgText>
                      </G>
                    );
                  })
                : null}
            </Svg>
          ) : null}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}
