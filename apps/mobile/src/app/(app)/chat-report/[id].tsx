import { OkResponse, REPORT_REASON_LABELS, ReportedConversationResponse } from '@semblee/shared';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Check, Eye } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import type { z } from 'zod';
import { Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { MessageList } from '@/features/chat/chat-view';
import { api } from '@/lib/api';
import { useSend } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';

/** A reported chat, read-only for the admin. The API records each time it's opened. */
export default function ReportedChat() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const theme = useTheme();
  // Loaded once, outside the query cache: every fetch is one recorded view, so nothing may
  // refetch it in the background.
  const [data, setData] = useState<z.output<typeof ReportedConversationResponse> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [reviewed, setReviewed] = useState(false);
  const load = useCallback(() => {
    api(`/api/chat-reports/${id}`, ReportedConversationResponse).then(setData, setError);
  }, [id]);
  useEffect(load, [load]);
  const retry = () => {
    setError(null);
    load();
  };
  const review = useSend(() => api(`/api/chat-reports/${id}`, OkResponse, { method: 'POST' }), {
    success: 'Marked reviewed',
    onDone: () => setReviewed(true),
  });
  const query = { isPending: !data && !error, data, error, refetch: retry };
  return (
    <Screen>
      <Stack.Screen options={{ title: 'Reported chat' }} />
      {query.isPending ? (
        <Loading />
      ) : !query.data ? (
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <View className="gap-1 border-b border-border p-4">
            <Text className="font-bold">{query.data.title}</Text>
            <Text className="text-sm text-muted-foreground">
              Reported: {REPORT_REASON_LABELS[query.data.report.reason]}
            </Text>
            <View className="flex-row items-center gap-2">
              <Eye size={14} color={theme.muted} />
              <Text className="flex-1 text-sm text-muted-foreground">
                Viewing is recorded. You can’t write here.
              </Text>
            </View>
          </View>
          <MessageList
            messages={query.data.messages.map((item) => ({ ...item, mine: false }))}
            groups
          />
          {query.data.report.reviewedAt || reviewed ? null : (
            <View className="border-t border-border p-4">
              <Button
                icon={Check}
                disabled={review.isPending}
                onPress={() => review.mutate(undefined)}
              >
                <Text>Mark reviewed</Text>
              </Button>
            </View>
          )}
        </>
      )}
    </Screen>
  );
}
