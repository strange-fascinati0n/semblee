import { placeTooltip, type Rect } from '@semblee/shared';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  AccessibilityInfo,
  findNodeHandle,
  PixelRatio,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path, Rect as SvgRect } from 'react-native-svg';
import { MotionView } from '@/components/ui/animated-pressable';
import { Button } from '@/components/ui/button';
import { CARD_CLASS } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { useTour } from './tour-provider';

const PADDING = 8;
const TARGET_RADIUS = 12;
const HOLE_RADIUS = TARGET_RADIUS + 4;
const ARROW = 14;
const fade = FadeIn.duration(150).reduceMotion(ReduceMotion.System);

/** Rounded rectangle path, drawn clockwise; with evenodd it cuts the hole out of the dim. */
function roundedRect({ x, y, width: w, height: h }: Rect, r: number) {
  return (
    `M${x + r},${y} H${x + w - r} A${r},${r} 0 0 1 ${x + w},${y + r} V${y + h - r} ` +
    `A${r},${r} 0 0 1 ${x + w - r},${y + h} H${x + r} A${r},${r} 0 0 1 ${x},${y + h - r} ` +
    `V${y + r} A${r},${r} 0 0 1 ${x + r},${y} Z`
  );
}

/** Keeps the ring on screen for controls at the edges (the first and last tab). */
const EDGE = 2;
function clampToScreen(hole: Rect, screen: { width: number; height: number }): Rect {
  const x = Math.max(EDGE, hole.x);
  const y = Math.max(EDGE, hole.y);
  const right = Math.min(screen.width - EDGE, hole.x + hole.width);
  const bottom = Math.min(screen.height - EDGE, hole.y + hole.height);
  return { x, y, width: right - x, height: bottom - y };
}

function measure(view: ComponentRef<typeof View>): Promise<Rect | null> {
  return new Promise((resolve) => {
    view.measureInWindow((x, y, width, height) =>
      resolve(width > 0 && height > 0 ? { x, y, width, height } : null),
    );
  });
}

/**
 * Dims everything except one real control and explains it. Touches anywhere, the control
 * included, do nothing while the tour shows: no accidental actions.
 */
export function TourOverlay() {
  const tour = useTour();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const screen = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  /** The measured hole for one step; a step without a control needs none. */
  const [measured, setMeasured] = useState<{ id: string; hole: Rect } | null>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const tooltip = useRef<ComponentRef<typeof View>>(null);
  const { step, target, next, back, direction } = tour;

  // Find the control, bring it into view, measure it. A missing control skips its step.
  useEffect(() => {
    let cancelled = false;
    if (!step?.target) return;
    const entry = target(step.target);
    if (!entry) {
      if (direction === 1) next();
      else back();
      return;
    }
    void (async () => {
      let rect = await measure(entry.view);
      const visibleTop = insets.top + 80;
      const visibleBottom = screen.height - insets.bottom - 160;
      if (rect && entry.scroll && (rect.y < visibleTop || rect.y + rect.height > visibleBottom)) {
        entry.scroll.scrollBy(rect.y - screen.height / 3);
        await new Promise((done) => setTimeout(done, 350));
        rect = await measure(entry.view);
      }
      if (cancelled) return;
      if (!rect) {
        if (direction === 1) next();
        else back();
        return;
      }
      setMeasured({
        id: step.id,
        hole: clampToScreen(
          {
            x: rect.x - PADDING,
            y: rect.y - PADDING,
            width: rect.width + PADDING * 2,
            height: rect.height + PADDING * 2,
          },
          screen,
        ),
      });
    })();
    return () => {
      cancelled = true;
    };
    // Re-measure when the screen or text size changes.
  }, [step, target, next, back, direction, screen.width, screen.height, fontScale, insets]);

  // Screen readers land on the tooltip, which reads the title and text.
  useEffect(() => {
    if (!step || !size) return;
    const node = tooltip.current && findNodeHandle(tooltip.current);
    if (node) AccessibilityInfo.setAccessibilityFocus(node);
  }, [step, measured, size]);

  if (!step) return null;
  const hole = step.target && measured?.id === step.id ? measured.hole : null;
  const ready = !step.target || hole !== null;
  const place = size && ready ? placeTooltip(hole, screen, size, insets) : null;
  const width = Math.min(screen.width - 32, 360);
  const last = tour.index === tour.total - 1;
  const full = `M0,0 H${screen.width} V${screen.height} H0 Z`;

  return (
    <View style={StyleSheet.absoluteFill}>
      {/* Takes every touch outside the tooltip, the highlighted control's included. */}
      <View
        style={StyleSheet.absoluteFill}
        onStartShouldSetResponder={() => true}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Svg width={screen.width} height={screen.height}>
          <Path
            d={hole ? `${full} ${roundedRect(hole, HOLE_RADIUS)}` : full}
            fill="rgba(0,0,0,0.65)"
            fillRule="evenodd"
          />
          {hole ? (
            <SvgRect
              x={hole.x}
              y={hole.y}
              width={hole.width}
              height={hole.height}
              rx={HOLE_RADIUS}
              fill="none"
              stroke={theme.brand}
              strokeWidth={2}
            />
          ) : null}
        </Svg>
      </View>
      {ready ? (
        <MotionView
          key={step.id}
          entering={fade}
          style={{
            position: 'absolute',
            width,
            left: place?.x ?? 16,
            top: place?.y ?? 0,
            opacity: place ? 1 : 0,
          }}
        >
          {place?.placement === 'below' && place.arrowX !== null ? (
            <Arrow x={place.arrowX} top color={theme.card} border={theme.border} />
          ) : null}
          <View
            ref={tooltip}
            accessible={false}
            accessibilityViewIsModal
            onLayout={(event) => {
              const { width: w, height: h } = event.nativeEvent.layout;
              if (!size || size.width !== w || Math.abs(size.height - h) > 1) {
                setSize({ width: w, height: h });
              }
            }}
            className={`gap-2 p-4 ${CARD_CLASS}`}
          >
            <View accessible accessibilityLabel={`${step.title}. ${step.text}`} className="gap-2">
              <Text className="text-sm text-muted-foreground">
                Step {tour.index + 1} of {tour.total}
              </Text>
              <Text accessibilityRole="header" className="text-lg font-bold">
                {step.title}
              </Text>
              <Text>{step.text}</Text>
            </View>
            <View className="flex-row flex-wrap items-center justify-between gap-2 pt-1">
              <Button variant="ghost" size="sm" onPress={tour.skip}>
                <Text className="text-muted-foreground">Skip tour</Text>
              </Button>
              <View className="flex-row gap-2">
                {tour.index > 0 ? (
                  <Button variant="outline" size="sm" onPress={back}>
                    <Text>Back</Text>
                  </Button>
                ) : null}
                <Button size="sm" onPress={next}>
                  <Text>{last ? 'Done' : 'Next'}</Text>
                </Button>
              </View>
            </View>
          </View>
          {place?.placement === 'above' && place.arrowX !== null ? (
            <Arrow x={place.arrowX} color={theme.card} border={theme.border} />
          ) : null}
        </MotionView>
      ) : null}
    </View>
  );
}

/** A small rotated square that points from the tooltip at the highlighted control. */
function Arrow({
  x,
  top,
  color,
  border,
}: {
  x: number;
  top?: boolean;
  color: string;
  border: string;
}) {
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: x - ARROW / 2,
        [top ? 'top' : 'bottom']: -ARROW / 2 + 1,
        width: ARROW,
        height: ARROW,
        backgroundColor: color,
        borderColor: border,
        borderLeftWidth: top ? 1 : 0,
        borderTopWidth: top ? 1 : 0,
        borderRightWidth: top ? 0 : 1,
        borderBottomWidth: top ? 0 : 1,
        transform: [{ rotate: '45deg' }],
        zIndex: 1,
      }}
    />
  );
}
