import { RosterResponse } from '@semblee/shared';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ClipboardCheck, Users } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { ListGroupItem, ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { StatusChip } from '@/components/status-chip';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { AccountResultSheet } from '@/features/accounts/account-result-sheet';
import { AddStudentSheet } from '@/features/accounts/add-student-sheet';
import { useApi } from '@/lib/hooks';
import type { CreatedAccount } from '@semblee/shared';

/** The admin's view of any class. */
export default function AdminRoster() {
  const { classId } = useLocalSearchParams<{ classId: string }>();
  const router = useRouter();
  const roster = useApi(['roster', classId], `/api/roster/${classId}`, RosterResponse);
  const [adding, setAdding] = useState(false);
  const [created, setCreated] = useState<CreatedAccount | null>(null);

  return (
    <Screen>
      <Stack.Screen options={{ title: roster.data?.className ?? 'Roster' }} />
      {roster.isPending ? (
        <Loading />
      ) : !roster.data ? (
        <ErrorState error={roster.error} onRetry={() => void roster.refetch()} />
      ) : (
        <FlatList
          data={roster.data.students}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4"
          ListEmptyComponent={<Empty title="No students yet. Tap + Student." icon={Users} />}
          renderItem={({ item, index }) => (
            <ListGroupItem index={index} count={roster.data.students.length}>
              <ListRow
                title={`${item.lastName}, ${item.firstName}`}
                subtitle={item.note ?? undefined}
                right={<StatusChip status={item.status} />}
                onPress={() => router.push(`/student/${item.id}`)}
              />
            </ListGroupItem>
          )}
        />
      )}
      <View className="flex-row gap-2 border-t border-border p-4">
        <Button
          className="flex-1"
          variant="outline"
          icon={ClipboardCheck}
          onPress={() => router.push(`/roll-call?classId=${classId}`)}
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
