import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { CARD_CLASS, cardShadow } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

/** A dashboard section: uppercase header, then one card. */
export function DashCard({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View className="gap-2">
      <View className="flex-row items-center gap-2 px-1 pt-2">
        {Icon ? <Icon size={16} color={theme.muted} /> : null}
        <Text
          accessibilityRole="header"
          className="flex-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
        >
          {title}
        </Text>
      </View>
      <View className={`gap-3 p-4 ${CARD_CLASS}`} style={cardShadow(theme)}>
        {children}
      </View>
    </View>
  );
}

/** A card's own failure: the rest of Home keeps showing. */
export function CardError({ onRetry }: { onRetry: () => void }) {
  return (
    <View className="gap-2">
      <Text className="font-semibold">Something went wrong</Text>
      <Button variant="outline" onPress={onRetry}>
        <Text>Try again</Text>
      </Button>
    </View>
  );
}

/** A muted one-liner for empty cards. */
export function CardNote({ children }: { children: ReactNode }) {
  return <Text className="text-muted-foreground">{children}</Text>;
}

/** "■ 412 Present": color swatch plus number and word, never color alone. */
export function LegendItem({
  color,
  value,
  label,
}: {
  color: string;
  value: number;
  label: string;
}) {
  return (
    <View className="flex-row items-center gap-2">
      <View style={{ width: 12, height: 12, borderRadius: 3, backgroundColor: color }} />
      <Text>
        <Text className="font-bold">{value}</Text> {label}
      </Text>
    </View>
  );
}
