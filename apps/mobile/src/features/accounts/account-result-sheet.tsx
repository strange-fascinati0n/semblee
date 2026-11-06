import type { CreatedAccount } from '@semblee/shared';
import * as Clipboard from 'expo-clipboard';
import { Share, View } from 'react-native';
import { toast } from 'sonner-native';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

export function AccountResultSheet({
  account,
  onClose,
}: {
  account: CreatedAccount | null;
  onClose: () => void;
}) {
  const details = account
    ? `SEMBLEE sign-in\nUsername: ${account.username}\nTemporary password: ${account.temporaryPassword}`
    : '';
  return (
    <Sheet open={Boolean(account)} onClose={onClose} title={account?.displayName ?? ''}>
      <View className="gap-1 rounded-xl bg-background p-4">
        <Text className="text-sm text-muted-foreground">Username</Text>
        <Text className="text-lg font-bold">{account?.username}</Text>
        <Text className="mt-2 text-sm text-muted-foreground">Temporary password</Text>
        <Text selectable className="text-lg font-bold">
          {account?.temporaryPassword}
        </Text>
      </View>
      <Text className="text-muted-foreground">
        Shown once. The student must change it at first sign-in.
      </Text>
      <View className="flex-row gap-2">
        <Button
          className="flex-1"
          variant="outline"
          onPress={() => void Clipboard.setStringAsync(details).then(() => toast.success('Copied'))}
        >
          <Text>Copy</Text>
        </Button>
        <Button
          className="flex-1"
          variant="outline"
          onPress={() => void Share.share({ message: details })}
        >
          <Text>Share</Text>
        </Button>
      </View>
      <Button onPress={onClose}>
        <Text>Done</Text>
      </Button>
    </Sheet>
  );
}
