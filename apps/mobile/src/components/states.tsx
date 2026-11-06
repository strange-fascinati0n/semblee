import type { ReactNode } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/api';
import { useTheme } from '@/lib/theme';

export function Loading() {
  const theme = useTheme();
  return (
    <View className="flex-1 items-center justify-center p-6">
      <ActivityIndicator size="large" color={theme.text} accessibilityLabel="Loading" />
    </View>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 p-6">
      <Text className="text-center text-lg font-semibold">{title}</Text>
      {children}
    </View>
  );
}

export function ErrorState({ error, onRetry }: { error?: unknown; onRetry?: () => void }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 p-6">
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
