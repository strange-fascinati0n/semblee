import {
  formatDateTime,
  HAZARD_TYPE_LABELS,
  type HazardReportItem,
  type Role,
} from '@semblee/shared';
import { Stack, useRouter, type Href } from 'expo-router';
import { ShieldCheck } from 'lucide-react-native';
import { useState } from 'react';
import { FilterRow } from '@/components/filter-row';
import { HAZARD_ICONS, HazardChip } from '@/components/hazard-chip';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Text } from '@/components/ui/text';
import { useHazards } from '@/features/hazards/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

type View = 'open' | 'all' | 'mine' | 'class';

function emptyText(role: Role, view: View): { title: string; hint?: string } {
  if (role === 'student') {
    return {
      title: 'No reports yet',
      hint: 'Use Report a hazard on the Hotlines tab if you see something unsafe.',
    };
  }
  if (role === 'admin')
    return { title: view === 'open' ? 'No open hazard reports' : 'No reports yet' };
  return { title: view === 'class' ? 'No reports from your class' : 'No reports yet' };
}

/** Students: their own reports. Advisers: theirs and their class's. Admins: the school's queue. */
export default function Hazards() {
  const router = useRouter();
  const theme = useTheme();
  const { data: me } = useMe();
  const { live } = useLive();
  const role = me?.role ?? 'student';
  const [view, setView] = useState<View>(role === 'admin' ? 'open' : 'mine');
  // The adviser's views come from the 'all' list; the admin's from open or all.
  const status = view === 'open' ? 'open' : 'all';
  const scope = view === 'class' ? 'class' : 'mine';
  const list = useHazards(status, scope, Boolean(me));
  const staff = role !== 'student';

  const filters =
    role === 'admin'
      ? [
          { value: 'open' as const, label: `Open (${live?.pendingHazards ?? 0})` },
          { value: 'all' as const, label: 'All' },
        ]
      : role === 'teacher'
        ? [
            { value: 'mine' as const, label: 'Mine' },
            { value: 'class' as const, label: 'My class' },
          ]
        : null;

  const subtitle = (item: HazardReportItem) =>
    [item.where, staff && !item.mine ? item.reporterName : null, staff ? item.className : null]
      .filter(Boolean)
      .join(' · ');

  const empty = emptyText(role, view);
  return (
    <Screen scroll refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      <Stack.Screen options={{ title: staff ? 'Hazard reports' : 'My reports' }} />
      {filters ? <FilterRow options={filters} value={view} onChange={setView} /> : null}
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.reports.length === 0 ? (
        <Empty title={empty.title} icon={ShieldCheck} hint={empty.hint} />
      ) : (
        <ListSection>
          {list.data.reports.map((item) => (
            <ListRow
              key={item.id}
              icon={HAZARD_ICONS[item.type]}
              iconColor={theme.tileGray}
              title={HAZARD_TYPE_LABELS[item.type]}
              onPress={() => router.push(`/hazard/${item.id}` as Href)}
            >
              <Text className="text-sm text-muted-foreground" numberOfLines={2}>
                {subtitle(item)}
              </Text>
              <HazardChip status={item.status} closeReason={item.closeReason} staff={staff} />
              <Text className="text-sm text-muted-foreground">
                {formatDateTime(item.createdAt)}
              </Text>
            </ListRow>
          ))}
        </ListSection>
      )}
    </Screen>
  );
}
