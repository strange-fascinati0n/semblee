import { TriangleAlert, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { Sheet } from './sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

type Props = {
  open: boolean;
  title: string;
  message?: string;
  confirmText: string;
  destructive?: boolean;
  /** Drill confirms use drill blue: drills are never red. */
  drill?: boolean;
  busy?: boolean;
  /** Shown above the message; destructive confirms default to a warning triangle. */
  icon?: LucideIcon;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmSheet({
  open,
  title,
  message,
  confirmText,
  destructive,
  drill,
  busy,
  icon,
  onConfirm,
  onClose,
}: Props) {
  const theme = useTheme();
  const Icon = icon ?? (destructive ? TriangleAlert : null);
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {Icon ? (
        <Icon
          size={32}
          color={destructive ? theme.danger : theme.text}
          accessibilityElementsHidden
        />
      ) : null}
      {message ? <Text className="text-muted-foreground">{message}</Text> : null}
      <View className="gap-2">
        <Button
          variant={destructive ? 'destructive' : drill ? 'drill' : 'default'}
          disabled={busy}
          haptic="impact"
          onPress={onConfirm}
        >
          <Text>{confirmText}</Text>
        </Button>
        <Button variant="outline" onPress={onClose}>
          <Text>Cancel</Text>
        </Button>
      </View>
    </Sheet>
  );
}
