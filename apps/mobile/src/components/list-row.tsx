import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { createContext, useContext, type ReactNode } from 'react';
import { View } from 'react-native';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { CARD_CLASS, cardShadow } from '@/components/ui/card';
import { cn } from '@/lib/utils';

const TILE = 32;
/** Row padding (16) + tile (32) + gap (12): dividers start past the tile, as in grouped lists. */
const INSET_WITH_ICON = 60;
const INSET = 16;

/**
 * Set by ListSection, or by ListGroupItem in a FlatList: the row draws flat with a hairline
 * divider instead of its own rounded card. `rounded` rounds the first and last row themselves.
 */
type Group = { index: number; count: number; rounded: boolean };
const GroupContext = createContext<Group | null>(null);

/** Wraps a FlatList row so a long list still reads as one grouped card. */
export function ListGroupItem({
  index,
  count,
  children,
}: {
  index: number;
  count: number;
  children: ReactNode;
}) {
  return (
    <GroupContext.Provider value={{ index, count, rounded: true }}>
      {children}
    </GroupContext.Provider>
  );
}

export function GroupItems({ children }: { children: ReactNode[] }) {
  return children.map((child, index) => (
    <GroupContext.Provider key={index} value={{ index, count: children.length, rounded: false }}>
      {child}
    </GroupContext.Provider>
  ));
}

/** 32dp rounded square, white icon on a solid theme color. */
export function IconTile({ icon: Icon, color }: { icon: LucideIcon; color: string }) {
  const theme = useTheme();
  // Dark mode's lighter brand red needs a dark icon to stay readable.
  const iconColor = color === theme.brand ? theme.onBrand : '#FFFFFF';
  return (
    <View
      className="items-center justify-center"
      style={{ width: TILE, height: TILE, borderRadius: 8, backgroundColor: color }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon size={18} color={iconColor} />
    </View>
  );
}

/** A hairline at the top of every row but the first in a group. */
export function useGroupDivider(hasIcon: boolean) {
  const theme = useTheme();
  const group = useContext(GroupContext);
  if (!group || group.index === 0) return null;
  return (
    <View
      pointerEvents="none"
      className="absolute right-0 top-0"
      style={{
        left: hasIcon ? INSET_WITH_ICON : INSET,
        height: 1,
        backgroundColor: theme.border,
      }}
    />
  );
}

/** Corner rounding for a row: its own card alone, flat in a section, first/last in a FlatList. */
export function useGroupShape() {
  const group = useContext(GroupContext);
  if (!group) return CARD_CLASS;
  if (!group.rounded) return '';
  return cn(
    'border-x border-border',
    group.index === 0 && 'rounded-t-card border-t',
    group.index === group.count - 1 && 'rounded-b-card border-b',
  );
}

type Props = {
  title: string;
  titleClassName?: string;
  subtitle?: string;
  /** Replaces the chevron, e.g. a status chip or extra controls. */
  right?: ReactNode;
  /** Muted text (or a small pill) before the chevron, e.g. a count. */
  value?: ReactNode;
  icon?: LucideIcon;
  iconColor?: string;
  /** Extra lines under the title, e.g. a phone number. */
  children?: ReactNode;
  onPress?: () => void;
  accessibilityLabel?: string;
};

export function ListRow({
  title,
  titleClassName,
  subtitle,
  right,
  value,
  icon,
  iconColor,
  children,
  onPress,
  accessibilityLabel,
}: Props) {
  const theme = useTheme();
  const shape = useGroupShape();
  const divider = useGroupDivider(Boolean(icon));
  const alone = !useContext(GroupContext);
  const className = cn('min-h-14 flex-row items-center gap-3 bg-card px-4 py-3', shape);
  const body = (
    <>
      {divider}
      {icon ? <IconTile icon={icon} color={iconColor ?? theme.brand} /> : null}
      <View className="flex-1 gap-0.5">
        <Text className={cn('font-semibold', titleClassName)}>{title}</Text>
        {subtitle ? <Text className="text-sm text-muted-foreground">{subtitle}</Text> : null}
        {children}
      </View>
      {typeof value === 'string' || typeof value === 'number' ? (
        <Text className="text-muted-foreground">{value}</Text>
      ) : (
        value
      )}
      {right}
      {onPress && !right ? <ChevronRight size={20} color={theme.muted} /> : null}
    </>
  );
  if (!onPress) {
    return (
      <View
        className={className}
        style={alone ? cardShadow(theme) : undefined}
        accessibilityLabel={accessibilityLabel}
      >
        {body}
      </View>
    );
  }
  return (
    <AnimatedPressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className={cn(className, 'active:bg-accent')}
      style={alone ? cardShadow(theme) : undefined}
    >
      {body}
    </AnimatedPressable>
  );
}
