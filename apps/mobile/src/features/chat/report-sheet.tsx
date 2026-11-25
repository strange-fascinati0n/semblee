import { ChatReportInput, OkResponse, REPORT_REASON_LABELS, REPORT_REASONS } from '@semblee/shared';
import { Flag } from 'lucide-react-native';
import { useState } from 'react';
import { FilterRow } from '@/components/filter-row';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useSend } from '@/lib/hooks';

type Reason = (typeof REPORT_REASONS)[number];

/** Report a chat to the school's admins; they can then read it, and each view is recorded. */
export function ReportSheet({
  conversationId,
  open,
  onClose,
}: {
  conversationId: string;
  open: boolean;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<Reason>('inappropriate');
  const report = useSend(
    () =>
      api(`/api/conversations/${conversationId}/report`, OkResponse, {
        method: 'POST',
        body: ChatReportInput.parse({ reason }),
      }),
    { success: 'Reported. An admin will review this chat.', onDone: onClose },
  );
  return (
    <Sheet open={open} onClose={onClose} title="Report this chat">
      <Text className="text-muted-foreground">
        A school admin will be able to read this whole chat. Each time they open it is recorded.
      </Text>
      <FilterRow
        wrap
        options={REPORT_REASONS.map((value) => ({ value, label: REPORT_REASON_LABELS[value] }))}
        value={reason}
        onChange={setReason}
      />
      <Button
        variant="destructive"
        icon={Flag}
        disabled={report.isPending}
        onPress={() => report.mutate(undefined)}
      >
        <Text>Report</Text>
      </Button>
    </Sheet>
  );
}
