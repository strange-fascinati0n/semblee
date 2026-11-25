import { AnnouncementListResponse, formatDateTime } from '@semblee/shared';
import { Stack } from 'expo-router';
import { Megaphone } from 'lucide-react-native';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Text } from '@/components/ui/text';
import { useApi } from '@/lib/hooks';

export default function Announcements() {
  const list = useApi(['announcement-list'], '/api/announcements', AnnouncementListResponse);
  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Announcements' }} />
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.announcements.length === 0 ? (
        <Empty title="No announcements" icon={Megaphone} />
      ) : (
        list.data.announcements.map((item) => (
          <View key={item.id} className="gap-1 rounded-xl bg-card p-4">
            <Text className="text-sm text-muted-foreground">
              {item.className} · {item.senderName} · {formatDateTime(item.createdAt)}
            </Text>
            <Text>{item.text}</Text>
          </View>
        ))
      )}
    </Screen>
  );
}
