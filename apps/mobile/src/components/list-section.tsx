import type { LucideIcon } from 'lucide-react-native';
import { Children, isValidElement, type ReactNode } from 'react';
import { View } from 'react-native';
import { GroupItems } from '@/components/list-row';
import { CARD_CLASS, cardShadow } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

type Props = {
  /** Shown uppercase and muted above the group; read as a header. */
  title?: string;
  /** Small icon before the header, for detail screens. */
  icon?: LucideIcon;
  /** Muted text under the group. */
  footer?: string;
  /** Padded content (fields, text) instead of rows separated by hairlines. */
  inset?: boolean;
  children: ReactNode;
};

/** A grouped list: header, one rounded card, footer. */
export function ListSection({ title, icon: Icon, footer, inset, children }: Props) {
  const theme = useTheme();
  const items = Children.toArray(children).filter(isValidElement);
  return (
    <View className="gap-2">
      {title ? (
        <View className="flex-row items-center gap-2 px-1 pt-2">
          {Icon ? <Icon size={16} color={theme.muted} /> : null}
          <Text
            accessibilityRole="header"
            className="flex-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {title}
          </Text>
        </View>
      ) : null}
      <View
        className={cn('overflow-hidden', CARD_CLASS, inset && 'gap-3 p-4')}
        style={cardShadow(theme)}
      >
        {inset ? children : <GroupItems>{items}</GroupItems>}
      </View>
      {footer ? <Text className="px-1 text-sm text-muted-foreground">{footer}</Text> : null}
    </View>
  );
}
