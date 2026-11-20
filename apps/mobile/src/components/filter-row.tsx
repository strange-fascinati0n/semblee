import { Pressable, ScrollView, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

type Props<T extends string> = {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Wrap onto more rows instead of scrolling sideways, so every option stays in view. */
  wrap?: boolean;
};

export function FilterRow<T extends string>({ options, value, onChange, wrap }: Props<T>) {
  const chips = options.map((option) => {
    const active = option.value === value;
    return (
      <Pressable
        key={option.value}
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        onPress={() => onChange(option.value)}
        className={cn(
          'min-h-12 justify-center rounded-full border border-border px-4',
          active ? 'bg-primary' : 'bg-card',
        )}
      >
        <Text className={cn('font-semibold', active && 'text-primary-foreground')}>
          {option.label}
        </Text>
      </Pressable>
    );
  });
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
