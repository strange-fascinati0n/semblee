import {
  AlertCreatedResponse,
  ALERT_SEVERITIES,
  ALERT_TYPE_LABELS,
  AlertStats,
  formatDateTime,
  HAZARD_TYPE_LABELS,
  HazardListResponse,
  SEVERITY_META,
  STATUS_LABELS,
  SUMMARY_ORDER,
  type AlertSeverity,
} from '@semblee/shared';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Send } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Field } from '@/components/field';
import { FilterRow } from '@/components/filter-row';
import { HAZARD_ICONS } from '@/components/hazard-chip';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View className="min-w-[30%] flex-1 items-center gap-1 rounded-card border border-border bg-card p-3">
      <Text className="text-2xl font-extrabold">{value}</Text>
      <Text className="text-center text-xs text-muted-foreground">{label}</Text>
    </View>
  );
}

export default function AlertDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const stats = useApi(['alert', id], `/api/alerts/${id}`, AlertStats, {
    refetchInterval: 5_000,
  });
  const theme = useTheme();
  const { data: me } = useMe();
  const linked = useApi(
    ['hazards', 'alert', id],
    `/api/hazard-reports?alertId=${id}`,
    HazardListResponse,
    { enabled: me?.role === 'admin' },
  );
  const [updating, setUpdating] = useState(false);
  const [message, setMessage] = useState('');
  const [severity, setSeverity] = useState<AlertSeverity>('critical');
  const [ending, setEnding] = useState(false);
  const [endNote, setEndNote] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const update = useSend(
    () =>
      api(`/api/alerts/${id}/update`, AlertCreatedResponse, {
        method: 'POST',
        body: { message, severity },
      }),
    {
      success: 'Update sent',
      onDone: () => {
        setUpdating(false);
        setMessage('');
      },
    },
  );
  const end = useSend(
    () =>
      api(`/api/alerts/${id}/end`, AlertCreatedResponse, {
        method: 'POST',
        body: { endNote: endNote || undefined },
      }),
    { success: 'All clear sent', onDone: () => router.back() },
  );
  const cancel = useSend(
    () => api(`/api/alerts/${id}/cancel`, AlertCreatedResponse, { method: 'POST' }),
    { success: 'Alert cancelled', onDone: () => router.back() },
  );

  if (stats.isPending) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Alert' }} />
        <Loading />
      </Screen>
    );
  }
  if (!stats.data) {
    return (
      <Screen>
        <ErrorState error={stats.error} onRetry={() => void stats.refetch()} />
      </Screen>
    );
  }
  const { alert, sent, received, counts } = stats.data;
  const active = alert.state === 'active';

  return (
    <Screen scroll>
      <Stack.Screen
        options={{
          title: `${ALERT_TYPE_LABELS[alert.type]} · ${SEVERITY_META[alert.severity].label}`,
        }}
      />
      <Text>{alert.message}</Text>
      <Text className="text-sm text-muted-foreground">
        Started {formatDateTime(alert.startedAt)}
        {alert.endedAt ? ` · Ended ${formatDateTime(alert.endedAt)}` : ''}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        <Stat label="Sent" value={sent} />
        <Stat label="Received" value={received} />
        {SUMMARY_ORDER.map((key) => (
          <Stat key={key} label={STATUS_LABELS[key]} value={counts[key]} />
        ))}
      </View>
      <Text className="text-xs text-muted-foreground">
        Received counts only phones that could report back. It may be lower than real delivery.
      </Text>
      {linked.data && linked.data.reports.length > 0 ? (
        <ListSection title="From hazard reports">
          {linked.data.reports.map((report) => (
            <ListRow
              key={report.id}
              icon={HAZARD_ICONS[report.type]}
              iconColor={theme.tileGray}
              title={HAZARD_TYPE_LABELS[report.type]}
              onPress={() => router.push(`/hazard/${report.id}` as Href)}
            >
              <Text className="text-sm text-muted-foreground" numberOfLines={2}>
                {[report.where, report.reporterName].filter(Boolean).join(' · ')}
              </Text>
            </ListRow>
          ))}
        </ListSection>
      ) : null}
      {active ? (
        <View className="gap-2">
          <Button
            icon={Send}
            onPress={() => {
              setSeverity(alert.severity);
              setUpdating(true);
            }}
          >
            <Text>Send update</Text>
          </Button>
          <Button className="bg-safe active:bg-safe" onPress={() => setEnding(true)}>
            <Text className="text-white">End alert (all clear)</Text>
          </Button>
          <Button variant="outline" onPress={() => setCancelling(true)}>
            <Text>Cancel (false alarm)</Text>
          </Button>
        </View>
      ) : null}

      <Sheet open={updating} onClose={() => setUpdating(false)} title="Send update">
        <FilterRow
          options={ALERT_SEVERITIES.map((value) => ({
            value,
            label: SEVERITY_META[value].label,
          }))}
          value={severity}
          onChange={setSeverity}
        />
        <Field
          label="Message"
          value={message}
          onChangeText={setMessage}
          multiline
          maxLength={280}
          className="min-h-24 py-3"
          textAlignVertical="top"
        />
        <Button
          icon={Send}
          disabled={!message.trim() || update.isPending}
          onPress={() => update.mutate(undefined)}
        >
          <Text>Send update</Text>
        </Button>
      </Sheet>
      <Sheet open={ending} onClose={() => setEnding(false)} title="End alert?">
        <Text className="text-muted-foreground">Everyone gets the all clear.</Text>
        <Field label="Note (optional)" value={endNote} onChangeText={setEndNote} maxLength={280} />
        <Button
          className="bg-safe active:bg-safe"
          disabled={end.isPending}
          onPress={() => end.mutate(undefined)}
        >
          <Text className="text-white">Send all clear</Text>
        </Button>
      </Sheet>
      <ConfirmSheet
        open={cancelling}
        title="Cancel as a false alarm?"
        message="Everyone is told it was a false alarm."
        confirmText="Cancel alert"
        destructive
        busy={cancel.isPending}
        onConfirm={() => cancel.mutate(undefined)}
        onClose={() => setCancelling(false)}
      />
    </Screen>
  );
}
