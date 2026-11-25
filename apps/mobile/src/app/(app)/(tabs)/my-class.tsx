import {
  matchesRosterFilter,
  RosterResponse,
  type CreatedAccount,
  type RosterFilter,
  type StatusChip as Chip,
} from '@semblee/shared';
import { useRouter } from 'expo-router';
import { ClipboardCheck, Search, Users } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { FilterRow } from '@/components/filter-row';
import { ListGroupItem, ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { StatusChip } from '@/components/status-chip';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { AccountResultSheet } from '@/features/accounts/account-result-sheet';
import { AddStudentSheet } from '@/features/accounts/add-student-sheet';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

const FILTERS: { value: RosterFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'needs_help', label: 'Needs Help' },
  { value: 'overdue', label: 'Overdue' },
  { value: 'missing', label: 'Missing' },
  { value: 'unknown', label: 'Unknown' },
  { value: 'absent', label: 'Absent' },
];

function countOf(statuses: Chip[], ...wanted: Chip[]) {
  return statuses.filter((status) => wanted.includes(status)).length;
}

export default function MyClass() {
  const theme = useTheme();
  const router = useRouter();
  const { data: me } = useMe();
  const { live } = useLive();
  const classId = me?.classId;
  const [filter, setFilter] = useState<RosterFilter>('all');
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState<CreatedAccount | null>(null);

  const roster = useApi(['roster', classId], `/api/roster/${classId}`, RosterResponse, {
    enabled: Boolean(classId),
    refetchInterval: live?.alert?.state === 'active' ? 15_000 : undefined,
  });

  const students = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (roster.data?.students ?? []).filter(
      (student) =>
        (filter === 'all' ||
          (student.status !== 'present' &&
            student.status !== 'unmarked' &&
            matchesRosterFilter(filter, student.status))) &&
        `${student.firstName} ${student.lastName}`.toLowerCase().includes(term),
    );
  }, [roster.data, filter, search]);

  if (!classId) {
    return (
      <Screen title="My Class">
        <Empty title="No advisory class yet. Ask the health office to assign one." icon={Users} />
      </Screen>
    );
  }
  if (roster.isPending) {
    return (
      <Screen title="My Class">
        <Loading />
      </Screen>
    );
  }
  if (!roster.data) {
    return (
      <Screen title="My Class">
        <ErrorState error={roster.error} onRetry={() => void roster.refetch()} />
      </Screen>
    );
  }

  const statuses = roster.data.students.map((student) => student.status);
  const inAlert = Boolean(roster.data.alertId);

  return (
    <Screen title="My Class" subtitle={`${roster.data.className} · ${statuses.length} students`}>
      <View className="gap-2 p-4 pb-2">
        {inAlert ? (
          <Text className="text-sm">
            Safe {countOf(statuses, 'safe', 'found')} · Help {countOf(statuses, 'needs_help')} ·
            Overdue {countOf(statuses, 'overdue')} · Missing {countOf(statuses, 'missing')} · Absent{' '}
            {countOf(statuses, 'absent')} · Unknown {countOf(statuses, 'unknown')}
          </Text>
        ) : null}
        {inAlert ? <FilterRow options={FILTERS} value={filter} onChange={setFilter} /> : null}
        <View className="justify-center">
          <Input
            placeholder="Search"
            value={search}
            onChangeText={setSearch}
            className="h-12 pl-11"
            accessibilityLabel="Search students"
          />
          <View className="absolute left-3" pointerEvents="none">
            <Search size={20} color={theme.muted} />
          </View>
        </View>
      </View>
      <FlatList
        className="flex-1"
        data={students}
        keyExtractor={(item) => item.id}
        contentContainerClassName="px-4 pb-4"
        keyboardShouldPersistTaps="handled"
        refreshing={roster.isRefetching}
        onRefresh={() => void roster.refetch()}
        ListEmptyComponent={
          <Empty
            title={statuses.length === 0 ? 'No students yet. Tap + Student.' : 'No matches'}
            icon={statuses.length === 0 ? Users : Search}
          />
        }
        renderItem={({ item, index }) => (
          <ListGroupItem index={index} count={students.length}>
            <ListRow
              title={`${item.lastName}, ${item.firstName}`}
              subtitle={
                [item.note, item.ringText, item.alertsOff ? 'Alerts off on this phone' : null]
                  .filter(Boolean)
                  .join(' · ') || undefined
              }
              right={<StatusChip status={item.status} />}
              onPress={() => router.push(`/student/${item.id}`)}
            />
          </ListGroupItem>
        )}
      />
      <View className="flex-row gap-2 border-t border-border p-4">
        <Button
          className="flex-1"
          variant="outline"
          icon={ClipboardCheck}
          onPress={() => router.push('/roll-call')}
        >
          <Text>Roll call</Text>
        </Button>
        <Button className="flex-1" onPress={() => setAdding(true)}>
          <Text>+ Student</Text>
        </Button>
      </View>
      <AddStudentSheet
        open={adding}
        classId={classId}
        onClose={() => setAdding(false)}
        onCreated={(account) => {
          setAdding(false);
          setCreated(account);
        }}
      />
      <AccountResultSheet account={created} onClose={() => setCreated(null)} />
    </Screen>
  );
}
