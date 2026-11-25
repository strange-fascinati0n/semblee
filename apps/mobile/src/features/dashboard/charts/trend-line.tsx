import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

export type TrendDot = { label: string; value: number | null };

const HEIGHT = 96;
const PAD = 6;

/** Percentages 0–100 over days, oldest first; dates under the first and last point. */
export function TrendLine({
  points,
  accessibilityLabel,
}: {
  points: TrendDot[];
  accessibilityLabel: string;
}) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const usable = Math.max(1, width - PAD * 2);
  const x = (index: number) =>
    PAD + (points.length === 1 ? usable / 2 : (index / (points.length - 1)) * usable);
  const y = (value: number) => PAD + (1 - value / 100) * (HEIGHT - PAD * 2);
  const drawn = points
    .map((point, index) => (point.value === null ? null : { x: x(index), y: y(point.value) }))
    .filter((point): point is { x: number; y: number } => point !== null);

  return (
    <View className="gap-1">
      <View
        style={{ height: HEIGHT }}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        accessible
        accessibilityRole="image"
        accessibilityLabel={accessibilityLabel}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            <Line
              x1={0}
              y1={y(100)}
              x2={width}
              y2={y(100)}
              stroke={theme.border}
              strokeDasharray="4 4"
            />
            <Line x1={0} y1={y(0)} x2={width} y2={y(0)} stroke={theme.border} />
            {drawn.length > 1 ? (
              <Polyline
                points={drawn.map((point) => `${point.x},${point.y}`).join(' ')}
                fill="none"
                stroke={theme.green}
                strokeWidth={3}
              />
            ) : null}
            {drawn.map((point, index) => (
              <Circle key={index} cx={point.x} cy={point.y} r={4} fill={theme.green} />
            ))}
          </Svg>
        ) : null}
      </View>
      <View className="flex-row justify-between gap-2" accessibilityElementsHidden>
        <Text className="text-xs text-muted-foreground">{points[0]?.label}</Text>
        {points.length > 1 ? (
          <Text className="text-xs text-muted-foreground">{points.at(-1)?.label}</Text>
        ) : null}
      </View>
    </View>
  );
}
