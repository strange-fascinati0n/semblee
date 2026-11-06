import { formatTime } from '@semblee/shared';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useNetwork } from '@/components/network';
import { openNotificationSettings } from '@/lib/notifications';

/** Never color alone: every bar says what it means. */
export function OfflineBar({ updatedAt }: { updatedAt?: number }) {
  const { online } = useNetwork();
  if (online) return null;
  return (
    <View className="bg-primary px-4 py-2">
      <Text className="text-sm font-semibold text-primary-foreground">
        {updatedAt ? `Offline · updated ${formatTime(updatedAt)}` : 'Offline'}
      </Text>
    </View>
  );
}

export function AlertsOffBar() {
  return (
    <Pressable
      className="min-h-12 justify-center bg-emergency px-4 py-2"
      accessibilityRole="button"
      onPress={() => void openNotificationSettings()}
    >
      <Text className="font-bold text-white">Alerts are OFF on this phone. Tap to turn on.</Text>
    </Pressable>
  );
}
