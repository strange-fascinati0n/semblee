import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import type { Segment } from './donut';

export type StackedBar = { label: string; caption: string; segments: Segment[] };

const HEIGHT = 96;

/** Vertical bars, one per group, heights relative to the biggest; labels wrap under each bar. */
export function StackedBars({
  bars,
  accessibilityLabel,
}: {
  bars: StackedBar[];
  accessibilityLabel: string;
}) {
  const totals = bars.map((bar) => bar.segments.reduce((sum, item) => sum + item.value, 0));
  const max = Math.max(1, ...totals);
  return (
    <View
      className="flex-row items-end gap-2"
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
    >
      {bars.map((bar, index) => (
        <View key={bar.label} className="flex-1 items-center gap-1">
          <View className="w-full justify-end" style={{ height: HEIGHT }}>
            <View
              className="w-full overflow-hidden rounded-md"
              style={{ height: Math.max(4, (totals[index]! / max) * HEIGHT) }}
            >
              {/* Top to bottom in reverse, so the first segment sits at the base. */}
              {[...bar.segments]
                .reverse()
                .map((item, part) =>
                  item.value > 0 ? (
                    <View key={part} style={{ flex: item.value, backgroundColor: item.color }} />
                  ) : null,
                )}
            </View>
          </View>
          <Text className="text-center text-xs font-semibold">{bar.label}</Text>
          <Text className="text-center text-xs text-muted-foreground">{bar.caption}</Text>
        </View>
      ))}
    </View>
  );
}
