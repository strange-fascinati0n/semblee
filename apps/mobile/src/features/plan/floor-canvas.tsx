/* eslint-disable react-hooks/refs -- the ref is only read inside gesture callbacks, never while rendering */
import {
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

function fitLevel(level: Level, width: number, height: number): ViewTransform {
  const points: Point[] = [
    ...level.rooms.flatMap((room) => room.polygon),
    ...level.exits,
    ...level.labels,
    ...level.stairs.flatMap((stair) => [
      stair,
      { x: stair.x + stair.width, y: stair.y + stair.height },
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
  const key = `${level.id}:${size.width}:${size.height}`;
  let current = stored;
  if (size.width > 0 && stored?.key !== key) {
    current = { key, fit: fitLevel(level, size.width, size.height) };
    setStored(current);
  }
  const fit = current?.fit ?? DEFAULT_FIT;

  const scale = useSharedValue(1);
  const startScale = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const { width, height } = size;

  const toWorld = useMemo(
    () =>
      (x: number, y: number, s: number, dx: number, dy: number): Point => {
        const contentX = width / 2 + (x - width / 2 - dx) / s;
        const contentY = height / 2 + (y - height / 2 - dy) / s;
        return { x: (contentX - fit.ox) / fit.ppm, y: (contentY - fit.oy) / fit.ppm };
      },
    [fit, width, height],
  );

  // A gesture keeps the callbacks it started with, so they read the latest handlers from here.
  const handlers = useRef({ onTap, onDragStart, onDragMove, onDragEnd, toWorld });
  useEffect(() => {
    handlers.current = { onTap, onDragStart, onDragMove, onDragEnd, toWorld };
  });

  const tapJs = (x: number, y: number, s: number, dx: number, dy: number) =>
    handlers.current.onTap?.(handlers.current.toWorld(x, y, s, dx, dy));
  const dragStartJs = (x: number, y: number, s: number, dx: number, dy: number) =>
    handlers.current.onDragStart?.(handlers.current.toWorld(x, y, s, dx, dy));
  const dragMoveJs = (x: number, y: number, s: number, dx: number, dy: number) =>
    handlers.current.onDragMove?.(handlers.current.toWorld(x, y, s, dx, dy));
  const dragEndJs = () => handlers.current.onDragEnd?.();

  const tap = Gesture.Tap().onEnd((event) => {
    scheduleOnRN(tapJs, event.x, event.y, scale.value, tx.value, ty.value);
  });

  const pinch = Gesture.Pinch()
    .onStart(() => {
      startScale.value = scale.value;
    })
    .onUpdate((event) => {
      scale.value = Math.min(12, Math.max(0.5, startScale.value * event.scale));
    });

  const pan = Gesture.Pan()
    .minPointers(drawing ? 2 : 1)
    .onStart(() => {
      startX.value = tx.value;
      startY.value = ty.value;
    })
    .onUpdate((event) => {
      tx.value = startX.value + event.translationX;
      ty.value = startY.value + event.translationY;
    });

  const draw = Gesture.Pan()
    .enabled(drawing)
    .maxPointers(1)
    .minDistance(4)
    .onStart((event) => {
      scheduleOnRN(dragStartJs, event.x, event.y, scale.value, tx.value, ty.value);
    })
    .onUpdate((event) => {
      scheduleOnRN(dragMoveJs, event.x, event.y, scale.value, tx.value, ty.value);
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
    for (let v = -50; v <= 150; v += 5) {
      gridLines.push(
        <Line
          key={`v${v}`}
          x1={X(v)}
          x2={X(v)}
          y1={Y(-50)}
          y2={Y(150)}
          stroke={theme.mapLine}
          strokeWidth={1}
        />,
        <Line
          key={`h${v}`}
          x1={X(-50)}
          x2={X(150)}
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
                    return (
                      <G key={room.id}>
                        <Polygon
                          points={room.polygon.map((p) => `${X(p.x)},${Y(p.y)}`).join(' ')}
                          fill={room.color}
                          fillOpacity={0.55}
                          stroke={selected ? theme.red : theme.chipGray}
                          strokeWidth={selected ? 3 : 1}
                        />
                        <SvgText
                          x={X(center.x)}
                          y={Y(center.y)}
                          fontSize={fontSize}
                          fontWeight="600"
                          fill={theme.text}
                          textAnchor="middle"
                        >
                          {room.name}
                        </SvgText>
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
