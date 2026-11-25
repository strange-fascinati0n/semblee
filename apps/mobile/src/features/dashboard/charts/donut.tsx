import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '@/lib/theme';

export type Segment = { value: number; color: string };

type Props = {
  segments: Segment[];
  /** Read out instead of the drawing; the numbers are also shown as text beside it. */
  accessibilityLabel: string;
  size?: number;
};

/** A ring split by value. Empty (all zero) draws a plain border-colored ring. */
export function Donut({ segments, accessibilityLabel, size = 112 }: Props) {
  const theme = useTheme();
  const stroke = 16;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const total = segments.reduce((sum, item) => sum + item.value, 0);
  let offset = 0;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={theme.border}
          strokeWidth={stroke}
          fill="none"
        />
        {total > 0
          ? segments
              .filter((item) => item.value > 0)
              .map((item, index) => {
                const length = (item.value / total) * circumference;
                const dash = `${length} ${circumference - length}`;
                const circle = (
                  <Circle
                    key={index}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    stroke={item.color}
                    strokeWidth={stroke}
                    strokeDasharray={dash}
                    strokeDashoffset={-offset}
                    fill="none"
                    // Start at twelve o'clock.
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  />
                );
                offset += length;
                return circle;
              })
          : null}
      </Svg>
    </View>
  );
}
