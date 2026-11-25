import { Check } from 'lucide-react-native';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { FAST, haptic } from '@/lib/motion';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Wrap onto more rows instead of scrolling sideways, so every option stays in view. */
  wrap?: boolean;
};

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const theme = useTheme();
  const progress = useSharedValue(active ? 1 : 0);
  useEffect(() => {
    progress.set(withTiming(active ? 1 : 0, FAST));
  }, [active, progress]);
  const fill = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(progress.value, [0, 1], [theme.card, theme.brandTint]),
    borderColor: interpolateColor(progress.value, [0, 1], [theme.border, theme.brand]),
  }));
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      className="min-h-12 flex-row items-center gap-1.5 rounded-full border px-4"
      style={fill}
    >
      {active ? <Check size={16} color={theme.brand} /> : null}
      <Text className={cn('font-semibold', active && 'text-brand')}>{label}</Text>
    </AnimatedPressable>
  );
}

export function FilterRow<T extends string>({ options, value, onChange, wrap }: Props<T>) {
  const chips = options.map((option) => (
    <Chip
      key={option.value}
      label={option.label}
      active={option.value === value}
      onPress={() => {
        if (option.value !== value) haptic.selection();
        onChange(option.value);
      }}
    />
  ));
  if (wrap) return <View className="flex-row flex-wrap gap-2">{chips}</View>;
  return (
    <ScrollView
      horizontal
      className="grow-0"
      showsHorizontalScrollIndicator={false}
      contentContainerClassName="items-start gap-2"
    >
      {chips}
    </ScrollView>
  );
}
