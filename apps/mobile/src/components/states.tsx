import { CloudOff, TriangleAlert, type LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useNetwork } from '@/components/network';
import { CARD_CLASS, cardShadow } from '@/components/ui/card';
import { MotionView } from '@/components/ui/animated-pressable';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/api';
import { fadeIn } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

/**
 * Three card-shaped blocks while a screen loads: one fade-in, no shimmer. `inline` is a small
 * spinner for places inside a list.
 */
export function Loading({ inline }: { inline?: boolean } = {}) {
  const theme = useTheme();
  if (inline) {
    return (
      <View className="items-center p-4">
        <ActivityIndicator color={theme.text} accessibilityLabel="Loading" />
      </View>
    );
  }
  return (
    <MotionView
      entering={fadeIn}
      className="gap-3 p-4"
      accessible
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
    >
      {[0, 1, 2].map((key) => (
        <View key={key} className={`gap-3 p-4 ${CARD_CLASS}`} style={cardShadow(theme)}>
          <View className="h-4 w-1/2 rounded-full" style={{ backgroundColor: theme.border }} />
          <View className="h-3 w-5/6 rounded-full" style={{ backgroundColor: theme.border }} />
          <View className="h-3 w-2/3 rounded-full" style={{ backgroundColor: theme.border }} />
        </View>
      ))}
    </MotionView>
  );
}

/** 48dp icon in a soft tinted circle. */
function StateIcon({ icon: Icon }: { icon: LucideIcon }) {
  const theme = useTheme();
  return (
    <View
      className="h-20 w-20 items-center justify-center rounded-full"
      style={{ backgroundColor: theme.brandTint }}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Icon size={40} color={theme.brand} />
    </View>
  );
}

export function Empty({
  title,
  icon,
  hint,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  /** One short line under the title. */
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-3 p-6">
      {icon ? <StateIcon icon={icon} /> : null}
      <Text className="text-center text-lg font-semibold">{title}</Text>
      {hint ? <Text className="text-center text-muted-foreground">{hint}</Text> : null}
      {children}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  const { online } = useNetwork();
  return (
    <View className="flex-1 items-center justify-center gap-3 p-6">
      <StateIcon icon={online ? TriangleAlert : CloudOff} />
      <Text className="text-center text-lg font-semibold">Something went wrong</Text>
      {error ? (
        <Text className="text-center text-muted-foreground">{errorMessage(error)}</Text>
      ) : null}
      {onRetry ? (
        <Button onPress={onRetry}>
          <Text>Try again</Text>
        </Button>
      ) : null}
    </View>
  );
}
