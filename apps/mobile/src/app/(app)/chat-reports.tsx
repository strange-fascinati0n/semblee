import { ChatReportListResponse, formatDateTime, REPORT_REASON_LABELS } from '@semblee/shared';
import { Stack, useRouter, type Href } from 'expo-router';
import { Flag } from 'lucide-react-native';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { useApi } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';

/** Admins: chats someone reported. Opening one is recorded in the audit log. */
export default function ChatReports() {
  const router = useRouter();
  const theme = useTheme();
  const list = useApi(['chat-reports'], '/api/chat-reports', ChatReportListResponse);
  return (
    <Screen scroll refreshing={list.isRefetching} onRefresh={() => void list.refetch()}>
      <Stack.Screen options={{ title: 'Reported chats' }} />
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.reports.length === 0 ? (
        <Empty title="No reported chats" icon={Flag} hint="Chats people report appear here." />
      ) : (
        <ListSection footer="Opening a reported chat is recorded.">
          {list.data.reports.map((report) => (
            <ListRow
              key={report.id}
              icon={Flag}
              iconColor={report.reviewedAt ? theme.tileGray : theme.tilePurple}
              title={report.title}
              subtitle={`${REPORT_REASON_LABELS[report.reason]} · ${formatDateTime(report.createdAt)}`}
              value={report.reviewedAt ? 'Reviewed' : 'New'}
              onPress={() => router.push(`/chat-report/${report.id}` as Href)}
            />
          ))}
        </ListSection>
      )}
    </Screen>
  );
}
