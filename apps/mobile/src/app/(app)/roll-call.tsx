import { AttendanceDayResponse, formatDate, OkResponse, type AttendanceDay } from '@semblee/shared';
import { useQueryClient } from '@tanstack/react-query';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Users } from 'lucide-react-native';
import { FlatList, View } from 'react-native';
import { toast } from 'sonner-native';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { sendOrQueue } from '@/lib/offline-queue';
import { useMe } from '@/lib/session';
import { cn } from '@/lib/utils';

export default function RollCall() {
  const params = useLocalSearchParams<{ classId?: string }>();
  const { data: me } = useMe();
  const classId = params.classId ?? me?.classId ?? '';
  const client = useQueryClient();
  const key = ['attendance', classId];
  const day = useApi(key, `/api/attendance?classId=${classId}`, AttendanceDayResponse, {
    enabled: Boolean(classId),
  });

  function mark(studentId: string, status: 'present' | 'absent') {
    client.setQueryData<AttendanceDay>(key, (old) =>
      old
        ? {
            ...old,
            students: old.students.map((item) =>
              item.id === studentId ? { ...item, status } : item,
            ),
          }
        : old,
    );
    void sendOrQueue('/api/attendance', { studentId, status }).then((result) => {
      if (result === 'queued') toast('Will send when online');
    });
  }

  const allPresent = useSend(
    () => api('/api/attendance/all-present', OkResponse, { method: 'POST', body: { classId } }),
    { success: 'Everyone marked present' },
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Roll call' }} />
      {day.isPending ? (
        <Loading />
      ) : !day.data ? (
        <ErrorState error={day.error} onRetry={() => void day.refetch()} />
      ) : day.data.students.length === 0 ? (
        <Empty title="No students yet" icon={Users} />
      ) : (
        <>
          <View className="gap-2 p-4 pb-2">
            <Text className="font-bold">{formatDate(`${day.data.date}T04:00:00Z`)}</Text>
            <Button variant="outline" onPress={() => allPresent.mutate(undefined)}>
              <Text>All present</Text>
            </Button>
          </View>
          <FlatList
            data={day.data.students}
            keyExtractor={(item) => item.id}
            contentContainerClassName="gap-2 px-4 pb-4"
            renderItem={({ item }) => (
              <View className="gap-2 rounded-card border border-border bg-card p-3">
                <Text className="font-semibold">
                  {item.lastName}, {item.firstName}
                </Text>
                <View className="flex-row gap-2">
                  {(['present', 'absent'] as const).map((status) => (
                    <AnimatedPressable
                      key={status}
                      accessibilityRole="button"
                      accessibilityState={{ selected: item.status === status }}
                      onPress={() => mark(item.id, status)}
                      className={cn(
                        'min-h-12 flex-1 items-center justify-center rounded-md border border-border',
                        item.status === status && 'bg-primary',
                      )}
                    >
                      <Text
                        className={cn(
                          'font-semibold capitalize',
                          item.status === status && 'text-primary-foreground',
                        )}
                      >
                        {status}
                      </Text>
                    </AnimatedPressable>
                  ))}
                </View>
              </View>
            )}
          />
        </>
      )}
    </Screen>
  );
}
