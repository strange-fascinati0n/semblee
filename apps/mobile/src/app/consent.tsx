import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { BackHandler, View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/api';
import { useAcceptConsent, useMe } from '@/lib/session';

/** Placeholder wording. FOR SCHOOL REVIEW: see docs/decisions.md. */
export default function Consent() {
  const router = useRouter();
  const accept = useAcceptConsent();
  const { data: me } = useMe();

  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => handler.remove();
  }, []);

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} scroll className="gap-4 p-6">
      <Text className="text-2xl font-bold">Your privacy</Text>
      <View className="gap-3">
        <Text>
          SEMBLEE helps {me?.school.name ?? 'the school'} reach and account for you in an emergency.
        </Text>
        <Text>
          We keep only your name, class and username, your safety status during an alert, and the
          emergency contact you choose to add.
        </Text>
        <Text>
          Your spot on the map is shared only during an alert or when you tap Share my location. It
          is deleted 24 hours after the alert ends.
        </Text>
        <Text>
          Your emergency contact is visible to you, and to the health office only during an active
          alert. Each time they view it, the view is recorded.
        </Text>
      </View>
      {accept.isError ? (
        <Text className="font-semibold text-destructive">{errorMessage(accept.error)}</Text>
      ) : null}
      <Button
        disabled={accept.isPending}
        onPress={() => accept.mutate(undefined, { onSuccess: () => router.replace('/') })}
      >
        <Text>I understand</Text>
      </Button>
    </Screen>
  );
}
