import { formatTime } from '@semblee/shared';
import { BellOff, WifiOff } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useNetwork } from '@/components/network';
import { openNotificationSettings } from '@/lib/notifications';
import { useTheme } from '@/lib/theme';

/** Never color alone: every bar says what it means. */
export function OfflineBar({ updatedAt }: { updatedAt?: number }) {
  const { online } = useNetwork();
  const theme = useTheme();
  if (online) return null;
  return (
    <View className="flex-row items-center gap-2 bg-primary px-4 py-2">
      <WifiOff size={16} color={theme.onPrimary} />
      <Text className="flex-1 text-sm font-semibold text-primary-foreground">
        {updatedAt ? `Offline · updated ${formatTime(updatedAt)}` : 'Offline'}
      </Text>
    </View>
  );
}

export function AlertsOffBar() {
  return (
    <Pressable
      className="min-h-12 flex-row items-center gap-2 bg-emergency px-4 py-2"
      accessibilityRole="button"
      onPress={() => void openNotificationSettings()}
    >
      <BellOff size={18} color="#FFFFFF" />
      <Text className="flex-1 font-bold text-white">
        Alerts are OFF on this phone. Tap to turn on.
      </Text>
    </Pressable>
  );
}
