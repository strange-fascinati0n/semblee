import { ChevronRight, type LucideIcon } from 'lucide-react-native';
import { View, useWindowDimensions } from 'react-native';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

export type Column = {
  key: string;
  label: string;
  /** Shown instead of the label in the header; the label is still read out. */
  icon?: LucideIcon;
};

export type Row = {
  id: string;
  /** The first, wrapping column: a class or student name. */
  name: string;
  /** Right-aligned values, one per column. */
  values: Record<string, string | number>;
  onPress?: () => void;
  accessibilityLabel?: string;
};

const NUMBER_COLUMN = 44;

/**
 * Name plus fixed right-aligned number columns. Word headers wrap mid-word at this width, so
 * number columns use icon headers and a legend under the rows names each icon. At font scale 1.3 and up each row stacks the
 * name above its numbers, labelled, so columns never collide.
 */
export function DataTable({
  nameLabel,
  columns,
  rows,
}: {
  nameLabel: string;
  columns: Column[];
  rows: Row[];
}) {
  const theme = useTheme();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= 1.3;

  return (
    <View>
      {stacked ? null : (
        <View className="min-h-10 flex-row items-center gap-2 border-b border-border pb-2">
          <Text className="flex-1 text-xs font-semibold uppercase text-muted-foreground">
            {nameLabel}
          </Text>
          {columns.map((column) => (
            <View
              key={column.key}
              style={{ width: NUMBER_COLUMN }}
              className="items-end"
              accessible
              accessibilityLabel={column.label}
            >
              {column.icon ? (
                <column.icon size={16} color={theme.muted} />
              ) : (
                <Text className="text-xs font-semibold uppercase text-muted-foreground">
                  {column.label}
                </Text>
              )}
            </View>
          ))}
          <View style={{ width: 20 }} />
        </View>
      )}
      {rows.map((row, index) => {
        const body = stacked ? (
          <View className="flex-1 gap-1">
            <Text className="font-semibold">{row.name}</Text>
            <Text className="text-sm text-muted-foreground">
              {columns.map((column) => `${column.label} ${row.values[column.key]}`).join(' · ')}
            </Text>
          </View>
        ) : (
          <>
            <Text className="flex-1 font-semibold">{row.name}</Text>
            {columns.map((column) => (
              <Text
                key={column.key}
                style={{ width: NUMBER_COLUMN }}
                className="text-right tabular-nums"
              >
                {row.values[column.key]}
              </Text>
            ))}
          </>
        );
        const className = cn(
          'min-h-12 flex-row items-center gap-2 py-2',
          index > 0 && 'border-t border-border',
        );
        const label =
          row.accessibilityLabel ??
          `${row.name}, ${columns.map((column) => `${column.label} ${row.values[column.key]}`).join(', ')}`;
        if (!row.onPress) {
          return (
            <View key={row.id} className={className} accessible accessibilityLabel={label}>
              {body}
              <View style={{ width: 20 }} />
            </View>
          );
        }
        return (
          <AnimatedPressable
            key={row.id}
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={row.onPress}
            className={cn(className, 'active:bg-accent')}
          >
            {body}
            <ChevronRight size={20} color={theme.muted} />
          </AnimatedPressable>
        );
      })}
      {stacked || !columns.some((column) => column.icon) ? null : (
        <View
          className="flex-row flex-wrap border-t border-border pt-2"
          importantForAccessibility="no-hide-descendants"
        >
          {columns.map((column) =>
            column.icon ? (
              <View key={column.key} className="mb-1 mr-3 flex-row items-center gap-1">
                <column.icon size={14} color={theme.muted} />
                {/* Non-breaking spaces: Android otherwise breaks "Alerts off" inside the item. */}
                <Text className="text-sm text-muted-foreground">
                  {column.label.replace(/ /g, ' ')}
                </Text>
              </View>
            ) : null,
          )}
        </View>
      )}
    </View>
  );
}
