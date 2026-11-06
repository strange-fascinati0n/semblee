import { View } from 'react-native';
import { Sheet } from './sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

type Props = {
  open: boolean;
  title: string;
  message?: string;
  confirmText: string;
  destructive?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmSheet({
  open,
  title,
  message,
  confirmText,
  destructive,
  busy,
  onConfirm,
  onClose,
}: Props) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {message ? <Text className="text-muted-foreground">{message}</Text> : null}
      <View className="gap-2">
        <Button
          variant={destructive ? 'destructive' : 'default'}
          disabled={busy}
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
