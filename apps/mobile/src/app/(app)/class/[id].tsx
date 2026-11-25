import { SummaryClassDetail, can } from '@semblee/shared';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Users } from 'lucide-react-native';
import { FlatList, View } from 'react-native';
import { Screen } from '@/components/screen';
import { ErrorState, Loading, Empty } from '@/components/states';
import { StatusChip } from '@/components/status-chip';
import { ListGroupItem, ListRow } from '@/components/list-row';
import { useApi } from '@/lib/hooks';
import { useMe } from '@/lib/session';

/** Names and status chips only: this is all that crosses class lines. */
export default function ClassList() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: me } = useMe();
  const query = useApi(['class', id], `/api/summary/classes/${id}`, SummaryClassDetail);
  const canOpen = can(me ?? null, 'roster.view', { kind: 'class', classId: id });

  return (
    <Screen>
      <Stack.Screen options={{ title: query.data?.name ?? 'Class' }} />
      {query.isPending ? (
        <Loading />
      ) : !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.students.length === 0 ? (
        <Empty title="No students yet" icon={Users} />
      ) : (
        <FlatList
          data={query.data.students}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4"
          renderItem={({ item, index }) => (
            <ListGroupItem index={index} count={query.data.students.length}>
              <ListRow
                title={item.name}
                right={
                  <View>
                    <StatusChip status={item.status} />
                  </View>
                }
                onPress={canOpen ? () => router.push(`/student/${item.id}`) : undefined}
              />
            </ListGroupItem>
          )}
        />
      )}
    </Screen>
  );
}
