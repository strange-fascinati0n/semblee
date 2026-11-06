import { useRouter, type Href } from 'expo-router';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { Text } from '@/components/ui/text';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { View } from 'react-native';

const TEACHER: { title: string; href: Href }[] = [
  { title: 'Announce', href: '/announce' },
  { title: 'Hotlines', href: '/directory' },
  { title: 'Profile', href: '/account' },
];

const ADMIN: { title: string; href: Href }[] = [
  { title: 'Requests', href: '/requests' },
  { title: 'Teachers', href: '/teachers' },
  { title: 'Classes', href: '/classes' },
  { title: 'Announce', href: '/announce' },
  { title: 'Hotline editor', href: '/hotline-editor' },
  { title: 'Settings', href: '/settings' },
  { title: 'Hotlines', href: '/directory' },
  { title: 'Profile', href: '/account' },
];

export default function More() {
  const router = useRouter();
  const { data: me } = useMe();
  const { live } = useLive();
  const items = me?.role === 'admin' ? ADMIN : TEACHER;
  return (
    <Screen scroll>
      {items.map((item) => (
        <ListRow
          key={item.title}
          title={item.title}
          right={
            item.title === 'Requests' && live?.pendingRequests ? (
              <View className="min-w-7 items-center rounded-full bg-primary px-2 py-1">
                <Text className="text-sm font-bold text-primary-foreground">
                  {live.pendingRequests}
                </Text>
              </View>
            ) : undefined
          }
          onPress={() => router.push(item.href)}
        />
      ))}
    </Screen>
  );
}
