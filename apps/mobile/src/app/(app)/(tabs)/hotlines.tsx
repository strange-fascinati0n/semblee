import { HotlineListResponse } from '@semblee/shared';
import { useRouter } from 'expo-router';
import { Phone, Plus } from 'lucide-react-native';
import { HotlineRow } from '@/components/hotline-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useApi } from '@/lib/hooks';
import { useMe } from '@/lib/session';

export default function Hotlines() {
  const router = useRouter();
  const { data: me } = useMe();
  const list = useApi(['hotlines'], '/api/hotlines', HotlineListResponse);

  if (list.isPending) {
    return (
      <Screen title="Hotlines">
        <Loading />
      </Screen>
    );
  }
  if (!list.data) {
    return (
      <Screen title="Hotlines">
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </Screen>
    );
  }
  if (list.data.hotlines.length === 0) {
    const isAdmin = me?.role === 'admin';
    return (
      <Screen title="Hotlines">
        <Empty
          title="No hotlines yet."
          icon={Phone}
          hint={
            isAdmin
              ? "Add the school's emergency numbers."
              : "Your school hasn't added hotlines yet."
          }
        >
          {isAdmin ? (
            <Button icon={Plus} onPress={() => router.push('/hotline-editor')}>
              <Text>Add hotline</Text>
            </Button>
          ) : null}
        </Empty>
      </Screen>
    );
  }
  return (
    <Screen
      scroll
      title="Hotlines"
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
    >
      <ListSection>
        {list.data.hotlines.map((hotline) => (
          <HotlineRow key={hotline.id} hotline={hotline} />
        ))}
      </ListSection>
    </Screen>
  );
}
