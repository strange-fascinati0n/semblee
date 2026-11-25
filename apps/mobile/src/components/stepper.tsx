import { Check } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { FAST } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

const DOT = 28;

/**
 * Numbered circles joined by a line: done steps turn into check marks, the current one is a
 * ring. Labels wrap under large text. Also "Step N of M" and a thin progress bar.
 */
export function Stepper({ steps, current }: { steps: string[]; current: number }) {
  const theme = useTheme();
  const total = steps.length;
  const fraction = total ? (current + 1) / total : 0;
  const progress = useSharedValue(fraction);
  useEffect(() => {
    progress.set(withTiming(fraction, FAST));
  }, [fraction, progress]);
  const bar = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const line = (filled: boolean, hidden: boolean) => (
    <View
      className="h-0.5 flex-1"
      style={{ backgroundColor: hidden ? 'transparent' : filled ? theme.brand : theme.border }}
    />
  );

  return (
    <View
      className="gap-3"
      accessible
      accessibilityLabel={`Step ${current + 1} of ${total}, ${steps[current] ?? ''}`}
    >
      <View className="flex-row">
        {steps.map((label, index) => {
          const done = index < current;
          const active = index === current;
          return (
            <View key={label} className="flex-1 items-center gap-1">
              <View className="w-full flex-row items-center">
                {line(index <= current, index === 0)}
                <View
                  className="items-center justify-center rounded-full"
                  style={{
                    width: DOT,
                    height: DOT,
                    backgroundColor: done ? theme.brand : theme.card,
                    borderWidth: 2,
                    borderColor: done || active ? theme.brand : theme.border,
                  }}
                >
                  {done ? (
                    <Check size={16} color={theme.onBrand} />
                  ) : (
                    <Text
                      className="text-sm font-bold"
                      style={{ color: active ? theme.brand : theme.muted }}
                    >
                      {index + 1}
                    </Text>
                  )}
                </View>
                {line(index < current, index === total - 1)}
              </View>
              <Text
                className={active ? 'text-center text-xs font-bold' : 'text-center text-xs'}
                style={{ color: active ? theme.text : theme.muted }}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </View>
      <View className="gap-1">
        <Text className="text-sm text-muted-foreground">
          Step {current + 1} of {total}
        </Text>
        <View
          className="h-1 overflow-hidden rounded-full"
          style={{ backgroundColor: theme.border }}
        >
          <Animated.View
            style={[{ height: 4, borderRadius: 2, backgroundColor: theme.brand }, bar]}
          />
        </View>
      </View>
    </View>
  );
}
