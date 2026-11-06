import { View } from 'react-native';
import { useEffect, useState } from 'react';
import { Screen } from '@/components/screen';
import { Text } from '@/components/ui/text';
import { notificationsAllowed } from '@/lib/notifications';
import { useMe } from '@/lib/session';

export default function Home() {
  const { data: me } = useMe();
  const [allowed, setAllowed] = useState<boolean | null>(null);
  useEffect(() => {
    void notificationsAllowed().then(setAllowed);
  }, []);
  return (
    <Screen scroll>
      <View className="gap-1 rounded-xl bg-card p-4">
        <Text className="text-xl font-bold">{me?.displayName}</Text>
        <Text className="capitalize text-muted-foreground">Role: {me?.role}</Text>
        <Text className="text-muted-foreground">
          {allowed === null ? '' : allowed ? 'Alerts are on' : 'Alerts are off'}
        </Text>
      </View>
    </Screen>
  );
}
