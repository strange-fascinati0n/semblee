import {
  AlertHistoryResponse,
  ALERT_TYPE_LABELS,
  formatDateTime,
  SEVERITY_META,
} from '@semblee/shared';
import { useRouter } from 'expo-router';
import { ArrowRight, Bell, Siren } from 'lucide-react-native';
import { ALERT_ICONS } from '@/components/alert-icons';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useEntrance } from '@/lib/motion';
import { MotionView } from '@/components/ui/animated-pressable';
import { useTheme } from '@/lib/theme';

const STATE = { active: 'Active', ended: 'Ended', cancelled: 'Cancelled' } as const;

export default function Alerts() {
  const router = useRouter();
  const theme = useTheme();
  const { live } = useLive();
  const list = useApi(['alerts'], '/api/alerts', AlertHistoryResponse);
  const active = live?.alert?.state === 'active' ? live.alert : null;
  const enter = useEntrance(Boolean(list.data));

  return (
    <Screen
      scroll
      title="Alerts"
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
    >
      {active ? (
        <Button
          size="lg"
          icon={Siren}
          iconRight={ArrowRight}
          onPress={() => router.push(`/alert/${active.id}`)}
        >
          <Text>Open active alert</Text>
        </Button>
      ) : (
        <Button
          size="lg"
          className="bg-emergency active:bg-emergency"
          icon={Siren}
          iconColor="#FFFFFF"
          haptic="impact"
          onPress={() => router.push('/alert-new')}
        >
          <Text className="text-lg font-extrabold text-white">Trigger alert</Text>
        </Button>
      )}
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.alerts.length === 0 ? (
        <Empty title="No alerts yet" icon={Bell} hint="Alerts you trigger appear here." />
      ) : (
        <MotionView entering={enter(0)}>
          <ListSection title="History">
            {list.data.alerts.map((alert) => (
              <ListRow
                key={alert.id}
                icon={ALERT_ICONS[alert.type]}
                iconColor={alert.state === 'active' ? theme.red : theme.tileGray}
                title={`${ALERT_TYPE_LABELS[alert.type]} · ${SEVERITY_META[alert.severity].label}`}
                subtitle={`${STATE[alert.state]} · ${formatDateTime(alert.startedAt)}`}
                onPress={() => router.push(`/alert/${alert.id}`)}
              />
            ))}
          </ListSection>
        </MotionView>
      )}
    </Screen>
  );
}
