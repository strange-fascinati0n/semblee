import { isValidNewPassword, PASSWORD_RULES } from '@semblee/shared';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/api';
import { useChangePassword } from '@/lib/session';

export default function ChangePassword() {
  const router = useRouter();
  const change = useChangePassword();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');

  // The forced step can't be skipped with the back button.
  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => handler.remove();
  }, []);

  const valid = isValidNewPassword(next) && next === again && current.length > 0;
  const mismatch = again.length > 0 && next !== again;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} scroll className="gap-4 p-6">
      <Text className="text-2xl font-bold">Choose your password</Text>
      <View className="gap-1">
        {PASSWORD_RULES.map((rule) => (
          <Text key={rule} className="text-muted-foreground">
            • {rule}
          </Text>
        ))}
      </View>
      {[
        { label: 'Temporary password', value: current, set: setCurrent },
        { label: 'New password', value: next, set: setNext },
        { label: 'New password again', value: again, set: setAgain },
      ].map((field) => (
        <View key={field.label} className="gap-2">
          <Text className="font-semibold">{field.label}</Text>
          <Input
            value={field.value}
            onChangeText={field.set}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            className="h-12"
            accessibilityLabel={field.label}
          />
        </View>
      ))}
      {mismatch ? (
        <Text className="font-semibold text-destructive">Passwords don’t match.</Text>
      ) : null}
      {change.isError ? (
        <Text className="font-semibold text-destructive">{errorMessage(change.error)}</Text>
      ) : null}
      <Button
        disabled={!valid || change.isPending}
        onPress={() =>
          change.mutate(
            { currentPassword: current, newPassword: next },
            { onSuccess: () => router.replace('/') },
          )
        }
      >
        <Text>Save password</Text>
      </Button>
    </Screen>
  );
}
