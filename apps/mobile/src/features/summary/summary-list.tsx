import {
  matchesSummaryFilter,
  SummaryResponse,
  AnnouncementListResponse,
  formatDateTime,
  type AnnouncementItem,
  type SummaryFilter,
} from '@semblee/shared';
import { useRouter } from 'expo-router';
import { Megaphone, Reply, School, ShieldCheck } from 'lucide-react-native';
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

type Props = {
  /** Home's large title and subtitle; School summary keeps its native header instead. */
  title?: string;
  subtitle?: string;
  /** The muted school name line, for School summary (Home shows it as the subtitle). */
  showSchoolName?: boolean;
  /** A student's latest announcement under the list, as on Home. */
  showAnnouncement?: boolean;
};

/** Green "All clear" card: no active alert at the school. */
export function AllClearCard({
  entering,
}: {
  entering?: ReturnType<ReturnType<typeof useEntrance>>;
}) {
  const theme = useTheme();
  return (
    <MotionView
      entering={entering}
      className="flex-row items-center gap-3 rounded-card border p-4"
      style={{ backgroundColor: theme.safeTint, borderColor: theme.border }}
    >
      <IconTile icon={ShieldCheck} color={theme.tileGreen} />
      <View className="flex-1">
        <Text className="text-lg font-bold" style={{ color: theme.safeText }}>
          All clear
        </Text>
        <Text className="text-muted-foreground">No active alerts at the school.</Text>
      </View>
    </MotionView>
  );
}

/** The newest announcement a student can see. */
export function AnnouncementCard({
  announcement,
  onReply,
  heading = true,
}: {
  announcement: AnnouncementItem;
  /** "Latest announcement" above it; off in the full list. */
  heading?: boolean;
  /** Students only: a private reply to the sender. Not shown during an alert. */
  onReply?: () => void;
}) {
  const theme = useTheme();
  return (
    <View className="gap-1 rounded-card border border-border bg-card p-4">
      {heading ? (
        <View className="flex-row items-center gap-2">
          <Megaphone size={18} color={theme.brand} />
          <Text accessibilityRole="header" className="flex-1 font-bold">
            Latest announcement
          </Text>
        </View>
      ) : null}
      <Text className="text-sm text-muted-foreground">
        {announcement.className} · {announcement.senderName} ·{' '}
        {formatDateTime(announcement.createdAt)}
      </Text>
      <Text>{announcement.text}</Text>
      {onReply ? (
        <Button variant="outline" icon={Reply} className="mt-2 self-start" onPress={onReply}>
          <Text>Reply</Text>
        </Button>
      ) : null}
    </View>
  );
}

/**
 * The school summary: All clear, School total, filter chips during alerts, a card per class,
 * Staff. Home during an alert and the School summary screen both show it unchanged.
 */
export function SummaryList({ title, subtitle, showSchoolName, showAnnouncement }: Props) {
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
    { enabled: Boolean(showAnnouncement) && me?.role === 'student' },
  );
  const latest = announcements.data?.announcements[0];
  const enter = useEntrance(Boolean(summary.data));
  const heading = { title, subtitle };

  if (summary.isPending) {
    return (
      <Screen {...heading}>
        <Loading />
      </Screen>
    );
  }
  if (!summary.data) {
    return (
      <Screen {...heading}>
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
      {...heading}
      refreshing={summary.isRefetching}
      onRefresh={() => void summary.refetch()}
    >
      {/* Wraps rather than truncating: long school names push the totals down. */}
      {showSchoolName && me ? (
        <Text accessibilityRole="header" className="text-sm text-muted-foreground">
          {me.school.name}
        </Text>
      ) : null}
      {alert ? null : <AllClearCard entering={next()} />}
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
      {showAnnouncement && latest ? <AnnouncementCard announcement={latest} /> : null}
    </Screen>
  );
}
