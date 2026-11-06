import { formatPhone, HotlineListResponse, type HotlineItem } from '@semblee/shared';
import { useRouter } from 'expo-router';
import { Linking, View } from 'react-native';
import { toast } from 'sonner-native';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useApi } from '@/lib/hooks';
import { useMe } from '@/lib/session';

async function call(hotline: HotlineItem) {
  try {
    await Linking.openURL(`tel:${hotline.number}`);
  } catch {
    toast.error(`Can't open the phone app. The number is ${formatPhone(hotline.number)}.`);
  }
}

export default function Hotlines() {
  const router = useRouter();
  const { data: me } = useMe();
  const list = useApi(['hotlines'], '/api/hotlines', HotlineListResponse);

  if (list.isPending) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (!list.data) {
    return (
      <Screen>
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </Screen>
    );
  }
  if (list.data.hotlines.length === 0) {
    return (
      <Screen>
        <Empty title="No hotlines yet.">
          {me?.role === 'admin' ? (
            <Button onPress={() => router.push('/hotline-editor')}>
              <Text>Add hotline</Text>
            </Button>
          ) : null}
        </Empty>
      </Screen>
    );
  }
  return (
    <Screen scroll refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      {list.data.hotlines.map((hotline) => (
        <View key={hotline.id} className="gap-2 rounded-xl bg-card p-4">
          <Text className="text-lg font-bold">{hotline.name}</Text>
          <Text className="text-lg">{formatPhone(hotline.number)}</Text>
          {hotline.description ? (
            <Text className="text-muted-foreground">{hotline.description}</Text>
          ) : null}
          <Button accessibilityLabel={`Call ${hotline.name}`} onPress={() => void call(hotline)}>
            <Text>Call</Text>
          </Button>
        </View>
      ))}
    </Screen>
  );
}
