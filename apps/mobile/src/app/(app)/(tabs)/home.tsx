import {
  matchesSummaryFilter,
  SummaryResponse,
  AnnouncementListResponse,
  formatDateTime,
  type SummaryFilter,
} from '@semblee/shared';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { FilterRow } from '@/components/filter-row';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ClassCard, TotalsRow } from '@/features/summary/class-card';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';

const FILTERS: { value: SummaryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'has_missing', label: 'Has Missing' },
  { value: 'has_help', label: 'Has Needs Help' },
];

export default function Home() {
  const router = useRouter();
  const { data: me } = useMe();
  const { live } = useLive();
  const active = live?.alert?.state === 'active';
  const [filter, setFilter] = useState<SummaryFilter>('all');
  const summary = useApi(['summary'], '/api/summary', SummaryResponse, {
    refetchInterval: active ? 15_000 : 60_000,
  });
  const announcements = useApi(
    ['announcements', live?.latestAnnouncementId],
    '/api/announcements',
    AnnouncementListResponse,
    { enabled: me?.role === 'student' },
  );
  const latest = announcements.data?.announcements[0];

  if (summary.isPending) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (!summary.data) {
    return (
      <Screen>
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      </Screen>
    );
  }
  const { classes, total, staff, alert } = summary.data;

  return (
    <Screen scroll refreshing={summary.isRefetching} onRefresh={() => void summary.refetch()}>
      {/* Wraps rather than truncating: long school names push the totals down. */}
      {me ? (
        <Text accessibilityRole="header" className="text-sm text-muted-foreground">
          {me.school.name}
        </Text>
      ) : null}
      {alert ? null : (
        <View className="rounded-xl bg-card p-4">
          <Text className="text-lg font-bold text-safe">All clear</Text>
          <Text className="text-muted-foreground">No active alerts at the school.</Text>
        </View>
      )}
      {classes.length === 0 ? (
        <Empty title="No classes yet">
          {me?.role === 'admin' ? (
            <Button onPress={() => router.push('/teachers')}>
              <Text>+ Teacher</Text>
            </Button>
          ) : null}
        </Empty>
      ) : (
        <>
          <TotalsRow title="School total" alert={total.alert} calm={total.calm} />
          {alert ? <FilterRow options={FILTERS} value={filter} onChange={setFilter} /> : null}
          {classes
            .filter((item) => matchesSummaryFilter(filter, item.alert))
            .map((item) => (
              <ClassCard
                key={item.id}
                item={item}
                onPress={() => router.push(`/class/${item.id}`)}
              />
            ))}
          {staff ? <TotalsRow title="Staff" alert={staff} calm={null} /> : null}
        </>
      )}
      {latest ? (
        <View className="gap-1 rounded-xl bg-card p-4">
          <Text className="text-sm text-muted-foreground">
            {latest.className} · {latest.senderName} · {formatDateTime(latest.createdAt)}
          </Text>
          <Text>{latest.text}</Text>
        </View>
      ) : null}
    </Screen>
  );
}
