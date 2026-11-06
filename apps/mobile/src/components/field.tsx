import type { ComponentProps } from 'react';
import { View } from 'react-native';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';

type Props = ComponentProps<typeof Input> & { label: string; hint?: string };

export function Field({ label, hint, className, ...props }: Props) {
  return (
    <View className="gap-2">
      <Text className="font-semibold">{label}</Text>
      <Input accessibilityLabel={label} className={className ?? 'h-12'} {...props} />
      {hint ? <Text className="text-sm text-muted-foreground">{hint}</Text> : null}
    </View>
  );
}
