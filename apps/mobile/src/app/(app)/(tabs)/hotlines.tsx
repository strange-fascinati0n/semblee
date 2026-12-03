import { HotlineListResponse } from '@semblee/shared';
import { useRouter, type Href } from 'expo-router';
import { ListChecks, Phone, Plus, TriangleAlert } from 'lucide-react-native';
import { HotlineRow } from '@/components/hotline-row';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useHazards } from '@/features/hazards/hooks';
import { useApi } from '@/lib/hooks';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

/** Report a hazard and My reports. Shown always: during an alert, a drill or a ring too. */
function HazardRows() {
  const router = useRouter();
  const theme = useTheme();
  const open = useHazards('open');
  const count = open.data?.reports.length;
  return (
    <ListSection>
      <ListRow
        title="Report a hazard"
        icon={TriangleAlert}
        iconColor={theme.orangeStrong}
        onPress={() => router.push('/hazard-new' as Href)}
      />
      <ListRow
        title="My reports"
        subtitle={count === undefined ? undefined : count ? `${count} open` : 'None open'}
        icon={ListChecks}
        iconColor={theme.tileGray}
        onPress={() => router.push('/hazards' as Href)}
      />
    </ListSection>
  );
}

export default function Hotlines() {
  const router = useRouter();
  const { data: me } = useMe();
  const list = useApi(['hotlines'], '/api/hotlines', HotlineListResponse);
  const isAdmin = me?.role === 'admin';

  return (
    <Screen
      scroll
      title="Hotlines"
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
    >
      {me?.role === 'admin' ? null : <HazardRows />}
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.hotlines.length === 0 ? (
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
      ) : (
        <ListSection title="Emergency numbers">
          {list.data.hotlines.map((hotline) => (
            <HotlineRow key={hotline.id} hotline={hotline} />
          ))}
        </ListSection>
      )}
    </Screen>
  );
}
