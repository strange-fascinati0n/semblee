import { Check } from 'lucide-react-native';
import type { ComponentProps, ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { useTheme, type Theme } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Light: a faint shadow; dark: the border alone, shadows don't show on dark pages. */
export function cardShadow(theme: Theme): ViewStyle {
  return theme.dark
    ? {}
    : {
        shadowColor: '#000000',
        shadowOpacity: 0.05,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 1 },
        elevation: 1,
      };
}

/** The card's look without padding, for groups that draw their own rows. */
export const CARD_CLASS = 'rounded-card border border-border bg-card';

type Props = {
  children: ReactNode;
  className?: string;
  style?: StyleProp<ViewStyle>;
  /** Brand tint, brand border and a "✓ Selected" tag. */
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityRole?: ComponentProps<typeof AnimatedPressable>['accessibilityRole'];
};

/** White rounded card: radius 16, 1px border, faint shadow, padding 16. */
export function Card({
  children,
  className,
  style,
  selected,
  onPress,
  accessibilityLabel,
  accessibilityRole,
}: Props) {
  const theme = useTheme();
  const look = [
    cardShadow(theme),
    selected
      ? { backgroundColor: theme.brandTint, borderColor: theme.brand, borderWidth: 2 }
      : null,
    style,
  ];
  const body = (
    <>
      {children}
      {selected ? <SelectedTag /> : null}
    </>
  );
  const classes = cn(CARD_CLASS, 'gap-3 p-4', className);
  if (!onPress) {
    return (
      <View className={classes} style={look} accessibilityLabel={accessibilityLabel}>
        {body}
      </View>
    );
  }
  return (
    <AnimatedPressable
      onPress={onPress}
      className={classes}
      style={look}
      accessibilityRole={accessibilityRole ?? 'button'}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={selected === undefined ? undefined : { selected }}
    >
      {body}
    </AnimatedPressable>
  );
}

export function SelectedTag() {
  const theme = useTheme();
  return (
    <View className="flex-row items-center gap-1 self-start">
      <Check size={16} color={theme.brand} />
      <Text className="text-sm font-semibold text-brand">Selected</Text>
    </View>
  );
}
