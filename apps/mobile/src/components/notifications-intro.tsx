import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useEffect, useState, type ReactNode } from 'react';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { registerDevice, requestNotifications } from '@/lib/notifications';

const ASKED = 'semblee.notifications-asked';

/** Android 13+ asks only a limited number of times, so we explain why before the system prompt. */
export function NotificationsIntro({ children }: { children: ReactNode }) {
  const [show, setShow] = useState<boolean | null>(null);

  useEffect(() => {
    void Promise.all([
      Notifications.getPermissionsAsync(),
      AsyncStorage.getItem(ASKED).catch(() => null),
    ]).then(([permission, asked]) => {
      setShow(permission.status !== 'granted' && permission.canAskAgain && !asked);
    });
  }, []);

  if (show === null) return null;
  if (!show) return children;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} className="justify-center gap-4 p-6">
      <Text className="text-2xl font-bold">Turn on alerts</Text>
      <Text>SEMBLEE needs notifications to warn you in an emergency.</Text>
      <Text className="text-muted-foreground">
        Delivery is usually seconds but not guaranteed. Battery saver, Do Not Disturb and silent
        mode can delay or mute an alert.
      </Text>
      <Button
        onPress={() => {
          void AsyncStorage.setItem(ASKED, '1').catch(() => undefined);
          void requestNotifications().then(() => {
            void registerDevice();
            setShow(false);
          });
        }}
      >
        <Text>Turn on alerts</Text>
      </Button>
    </Screen>
  );
}
