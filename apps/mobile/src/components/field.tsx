import type { LucideIcon } from 'lucide-react-native';
import { useState, type ComponentProps } from 'react';
import { View } from 'react-native';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

type Props = ComponentProps<typeof Input> & { label: string; hint?: string; icon?: LucideIcon };

/** Label, input and hint. The focused input shows a 2dp ring border. */
export function Field({ label, hint, icon: Icon, className, onFocus, onBlur, ...props }: Props) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View className="gap-2">
      <Text className="font-semibold">{label}</Text>
      <View className="justify-center">
        <Input
          accessibilityLabel={label}
          className={cn(className ?? 'h-12', Icon && 'pl-11', focused && 'border-2 border-brand')}
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          {...props}
        />
        {Icon ? (
          <View className="absolute left-3" pointerEvents="none">
            <Icon size={20} color={theme.muted} />
          </View>
        ) : null}
      </View>
      {hint ? <Text className="text-sm text-muted-foreground">{hint}</Text> : null}
    </View>
  );
}
