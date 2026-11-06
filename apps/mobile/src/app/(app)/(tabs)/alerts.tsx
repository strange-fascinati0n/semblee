import {
  AlertHistoryResponse,
  ALERT_TYPE_LABELS,
  formatDateTime,
  SEVERITY_META,
} from '@semblee/shared';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';

const STATE = { active: 'Active', ended: 'Ended', cancelled: 'Cancelled' } as const;

export default function Alerts() {
  const router = useRouter();
  const { live } = useLive();
  const list = useApi(['alerts'], '/api/alerts', AlertHistoryResponse);
  const active = live?.alert?.state === 'active' ? live.alert : null;

  return (
    <Screen scroll refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      {active ? (
        <Button size="lg" onPress={() => router.push(`/alert/${active.id}`)}>
          <Text>Open active alert</Text>
        </Button>
      ) : (
        <Button
          size="lg"
          className="bg-emergency active:bg-emergency"
          onPress={() => router.push('/alert-new')}
        >
          <Text className="text-lg font-extrabold text-white">Trigger alert</Text>
        </Button>
      )}
      <Text className="font-bold">History</Text>
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.alerts.length === 0 ? (
        <Empty title="No alerts yet" />
      ) : (
        list.data.alerts.map((alert) => (
          <View key={alert.id}>
            <ListRow
              title={`${ALERT_TYPE_LABELS[alert.type]} · ${SEVERITY_META[alert.severity].label}`}
              subtitle={`${STATE[alert.state]} · ${formatDateTime(alert.startedAt)}`}
              onPress={() => router.push(`/alert/${alert.id}`)}
            />
          </View>
        ))
      )}
    </Screen>
  );
}
