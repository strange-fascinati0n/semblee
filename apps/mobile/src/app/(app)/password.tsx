import { isValidNewPassword, PASSWORD_RULES } from '@semblee/shared';
import { Stack, useRouter } from 'expo-router';
import { Lock, Save } from 'lucide-react-native';
import { useState } from 'react';
import { toast } from 'sonner-native';
import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/api';
import { useChangePassword } from '@/lib/session';

export default function Password() {
  const router = useRouter();
  const change = useChangePassword();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const secure = {
    icon: Lock,
    secureTextEntry: true,
    autoCapitalize: 'none',
    autoCorrect: false,
  } as const;

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Change password' }} />
      {PASSWORD_RULES.map((rule) => (
        <Text key={rule} className="text-muted-foreground">
          • {rule}
        </Text>
      ))}
      <Field label="Current password" value={current} onChangeText={setCurrent} {...secure} />
      <Field label="New password" value={next} onChangeText={setNext} {...secure} />
      <Field label="New password again" value={again} onChangeText={setAgain} {...secure} />
      {change.isError ? (
        <Text className="font-semibold text-destructive">{errorMessage(change.error)}</Text>
      ) : null}
      <Button
        icon={Save}
        disabled={!isValidNewPassword(next) || next !== again || !current || change.isPending}
        onPress={() =>
          change.mutate(
            { currentPassword: current, newPassword: next },
            {
              onSuccess: () => {
                toast.success('Password changed');
                router.back();
              },
            },
          )
        }
      >
        <Text>Save password</Text>
      </Button>
    </Screen>
  );
}
