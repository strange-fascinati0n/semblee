import {
  matchesSummaryFilter,
  SummaryResponse,
  AnnouncementListResponse,
  formatDateTime,
  type SummaryFilter,
} from '@semblee/shared';
import { useRouter } from 'expo-router';
import { Megaphone, School, ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { FilterRow } from '@/components/filter-row';
import { IconTile } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { MotionView } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { ClassCard, TotalsRow } from '@/features/summary/class-card';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useEntrance } from '@/lib/motion';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

const FILTERS: { value: SummaryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'has_missing', label: 'Has Missing' },
  { value: 'has_help', label: 'Has Needs Help' },
];

export default function Home() {
  const router = useRouter();
  const theme = useTheme();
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
  const enter = useEntrance(Boolean(summary.data));
  const title = { title: 'Home', subtitle: me?.school.name };

  if (summary.isPending) {
    return (
      <Screen title="Home" subtitle={me?.school.name}>
        <Loading />
      </Screen>
    );
  }
  if (!summary.data) {
    return (
      <Screen title="Home" subtitle={me?.school.name}>
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      </Screen>
    );
  }
  const { classes, total, staff, alert } = summary.data;
  // Cards ease in on first show only, never on a poll, live update or pull-to-refresh.
  let order = 0;
  const next = () => enter(order++);

  return (
    <Screen
      scroll
      {...title}
      refreshing={summary.isRefetching}
      onRefresh={() => void summary.refetch()}
    >
      {alert ? null : (
        <MotionView
          entering={next()}
          className="flex-row items-center gap-3 rounded-xl p-4"
          style={{ backgroundColor: theme.safeTint }}
        >
          <IconTile icon={ShieldCheck} color={theme.tileGreen} />
          <View className="flex-1">
            <Text className="text-lg font-bold" style={{ color: theme.safeText }}>
              All clear
            </Text>
            <Text className="text-muted-foreground">No active alerts at the school.</Text>
          </View>
        </MotionView>
      )}
      {classes.length === 0 ? (
        <Empty
          title="No classes yet"
          icon={School}
          hint={
            me?.role === 'admin'
              ? 'Add a teacher to create the first class.'
              : "Your school's classes will appear here."
          }
        >
          {me?.role === 'admin' ? (
            <Button onPress={() => router.push('/teachers')}>
              <Text>+ Teacher</Text>
            </Button>
          ) : null}
        </Empty>
      ) : (
        <>
          <MotionView entering={next()}>
            <TotalsRow title="School total" alert={total.alert} calm={total.calm} />
          </MotionView>
          {alert ? <FilterRow options={FILTERS} value={filter} onChange={setFilter} /> : null}
          {classes
            .filter((item) => matchesSummaryFilter(filter, item.alert))
            .map((item) => (
              <MotionView key={item.id} entering={next()}>
                <ClassCard item={item} onPress={() => router.push(`/class/${item.id}`)} />
              </MotionView>
            ))}
          {staff ? (
            <MotionView entering={next()}>
              <TotalsRow title="Staff" alert={staff} calm={null} staff />
            </MotionView>
          ) : null}
        </>
      )}
      {latest ? (
        <View className="gap-1 rounded-xl bg-card p-4">
          <View className="flex-row items-center gap-2">
            <Megaphone size={18} color={theme.text} />
            <Text accessibilityRole="header" className="flex-1 font-bold">
              Latest announcement
            </Text>
          </View>
          <Text className="text-sm text-muted-foreground">
            {latest.className} · {latest.senderName} · {formatDateTime(latest.createdAt)}
          </Text>
          <Text>{latest.text}</Text>
        </View>
      ) : null}
    </Screen>
  );
}
