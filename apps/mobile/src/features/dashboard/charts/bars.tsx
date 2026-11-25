import type { DrillBar } from '@semblee/shared';
import { View } from 'react-native';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

const HEIGHT = 96;

/**
 * Drill bars in drill blue: height = minutes until everyone was accounted for. A drill where not
 * everyone was, or with no report yet, is a hollow outline. Each bar opens its report.
 */
export function Bars({ bars, onPress }: { bars: DrillBar[]; onPress: (id: string) => void }) {
  const theme = useTheme();
  const max = Math.max(1, ...bars.map((bar) => bar.minutes ?? 0));
  return (
    <View className="flex-row items-end gap-2">
      {bars.map((bar) => {
        const hollow = bar.minutes === null;
        const height = hollow ? HEIGHT : Math.max(6, (bar.minutes! / max) * HEIGHT);
        const percent = bar.percent === null ? '' : `${bar.percent}% confirmed`;
        return (
          <AnimatedPressable
            key={bar.id}
            accessibilityRole="button"
            accessibilityLabel={`${bar.label}, ${bar.caption}${percent ? `, ${percent}` : ''}. Open report`}
            onPress={() => onPress(bar.id)}
            className="min-h-12 flex-1 items-center gap-1"
          >
            <View className="w-full justify-end" style={{ height: HEIGHT }}>
              <View
                className="w-full rounded-md"
                style={
                  hollow
                    ? {
                        height,
                        borderWidth: 2,
                        borderColor: theme.drillLine,
                        borderStyle: 'dashed',
                      }
                    : { height, backgroundColor: theme.drill }
                }
              />
            </View>
            <Text className="text-center text-xs font-semibold">{bar.caption}</Text>
            {bar.percent !== null ? (
              <Text className="text-center text-xs text-muted-foreground">{bar.percent}%</Text>
            ) : null}
          </AnimatedPressable>
        );
      })}
    </View>
  );
}
