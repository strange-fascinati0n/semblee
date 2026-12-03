import {
  ALERT_TYPE_LABELS,
  ApiError,
  CLOSE_REASON_LABELS,
  CLOSE_REASONS,
  formatDateTime,
  formatTime,
  HAZARD_TYPE_LABELS,
  HAZARD_SHORT_LABELS,
  HazardDetailResponse,
  hazardPlaceText,
  OkResponse,
  OpenConversationResponse,
  SEVERITY_META,
  type CloseReason,
  type HazardDetail,
} from '@semblee/shared';
import { Stack, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Link2, MessageCircle, SearchX, Siren } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Field } from '@/components/field';
import { FilterRow } from '@/components/filter-row';
import { HazardChip } from '@/components/hazard-chip';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { usePlan } from '@/features/hazards/hooks';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

type Review = {
  action: 'resolve' | 'close' | 'link';
  closeReason?: CloseReason;
  reviewNote?: string;
  alertId?: string;
};

/** What happened to a reviewed report, for staff. */
function reviewLine(report: HazardDetail): string | null {
  const by = report.reviewedByName ?? 'the health office';
  const at = report.reviewedAt ? formatTime(report.reviewedAt) : '';
  switch (report.status) {
    case 'escalated':
      return `Escalated to a school alert at ${at} by ${by}`;
    case 'resolved':
      return `Resolved by ${by} · ${at}`;
    case 'closed':
      return `Closed (${report.closeReason ? CLOSE_REASON_LABELS[report.closeReason] : 'closed'}) by ${by}`;
    default:
      return null;
  }
}

function Info({ label, text }: { label: string; text: string }) {
  return (
    <ListRow title={label}>
      <Text>{text}</Text>
    </ListRow>
  );
}

export default function HazardReport() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { data: me } = useMe();
  const { live } = useLive();
  const { plan } = usePlan();
  const detail = useApi(['hazard', id], `/api/hazard-reports/${id}`, HazardDetailResponse);
  const [resolving, setResolving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [linking, setLinking] = useState(false);
  const [note, setNote] = useState('');
  const [reason, setReason] = useState<CloseReason | null>(null);

  const done = () => {
    setResolving(false);
    setClosing(false);
    setLinking(false);
    setNote('');
    setReason(null);
  };
  const review = useSend(
    (input: Review) =>
      api(`/api/hazard-reports/${id}/review`, OkResponse, { method: 'POST', body: input }),
    { success: 'Done', onDone: done },
  );
  const message = useSend(
    (userId: string) =>
      api('/api/conversations', OpenConversationResponse, { method: 'POST', body: { userId } }),
    { onDone: ({ conversationId }) => router.push(`/chat/${conversationId}` as Href) },
  );
  // Another admin may have handled it first: the toast says so, and the screen shows what they did.
  const submit = (input: Review) =>
    review.mutate(input, {
      onError: () => {
        done();
        void detail.refetch();
      },
    });

  if (detail.isPending) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Hazard report' }} />
        <Loading />
      </Screen>
    );
  }
  if (!detail.data) {
    const missing = detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Hazard report' }} />
        {missing ? (
          <Empty title="This report isn't available." icon={SearchX} />
        ) : (
          <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
        )}
      </Screen>
    );
  }

  const report = detail.data.report;
  const staff = me?.role !== 'student';
  const admin = me?.role === 'admin';
  const open = report.status === 'new' || report.status === 'seen';
  const active = live?.alert?.state === 'active' ? live.alert : null;
  const activeName = active
    ? `${ALERT_TYPE_LABELS[active.type]} · ${SEVERITY_META[active.severity].label}`
    : '';
  const line = staff ? reviewLine(report) : null;
  const reporterId = report.reporterId;

  return (
    <Screen scroll refreshing={detail.isRefetching} onRefresh={() => void detail.refetch()}>
      <Stack.Screen options={{ title: `${HAZARD_SHORT_LABELS[report.type]} report` }} />
      <HazardChip status={report.status} closeReason={report.closeReason} staff={staff} />
      <Text className="text-muted-foreground">Sent {formatDateTime(report.createdAt)}</Text>
      {!staff && report.status === 'escalated' ? (
        <Text className="font-semibold">
          Raised to a school alert: follow the alert instructions.
        </Text>
      ) : null}
      {line ? <Text className="font-semibold">{line}</Text> : null}

      <ListSection>
        {[
          <Info key="type" label="What" text={HAZARD_TYPE_LABELS[report.type]} />,
          <Info
            key="place"
            label="Building and floor"
            text={hazardPlaceText(plan, report.buildingId, report.levelId)}
          />,
          <Info key="where" label="Where exactly" text={report.where} />,
          ...(report.note ? [<Info key="note" label="Anything else" text={report.note} />] : []),
          ...(report.reviewNote
            ? [<Info key="review" label="Note from the health office" text={report.reviewNote} />]
            : []),
        ]}
      </ListSection>

      {staff ? (
        <ListSection title="Reporter">
          {[
            <Info
              key="who"
              label={report.mine ? 'You' : (report.reporterName ?? 'Unknown')}
              text={report.className ?? 'No class'}
            />,
            <Info
              key="seen"
              label="Seen"
              text={
                report.seenAt
                  ? `${formatDateTime(report.seenAt)} by ${report.seenByName ?? 'the health office'}`
                  : 'Not yet'
              }
            />,
          ]}
        </ListSection>
      ) : null}

      {admin && open ? (
        <View className="gap-2">
          {active ? (
            <Button icon={Link2} onPress={() => setLinking(true)}>
              <Text>Link to active alert</Text>
            </Button>
          ) : (
            <Button
              icon={Siren}
              iconColor="#FFFFFF"
              className="bg-emergency active:bg-emergency"
              onPress={() => router.push(`/alert-new?hazardReportId=${report.id}` as Href)}
            >
              <Text className="font-extrabold text-white">Escalate to school alert</Text>
            </Button>
          )}
          <Button variant="outline" onPress={() => setResolving(true)}>
            <Text>Resolve</Text>
          </Button>
          <Button variant="outline" onPress={() => setClosing(true)}>
            <Text>Close</Text>
          </Button>
        </View>
      ) : null}

      {admin && (report.status === 'escalated' || reporterId) ? (
        <ListSection>
          {[
            ...(report.status === 'escalated' && report.alertId
              ? [
                  <ListRow
                    key="alert"
                    title="Open alert"
                    icon={Siren}
                    iconColor={theme.tileGray}
                    onPress={() => router.push(`/alert/${report.alertId}` as Href)}
                  />,
                ]
              : []),
            ...(reporterId
              ? [
                  <ListRow
                    key="message"
                    title={`Message ${report.reporterFirstName ?? 'reporter'}`}
                    icon={MessageCircle}
                    iconColor={theme.brand}
                    onPress={() => !message.isPending && message.mutate(reporterId)}
                  />,
                ]
              : []),
          ]}
        </ListSection>
      ) : null}

      <Sheet open={resolving} onClose={() => setResolving(false)} title="Resolve report">
        <Field
          label="Note to the reporter (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={200}
          multiline
          className="min-h-20 py-3"
          textAlignVertical="top"
          hint={`${note.length}/200`}
        />
        <Button
          disabled={review.isPending}
          onPress={() => submit({ action: 'resolve', reviewNote: note.trim() || undefined })}
        >
          <Text>Mark resolved</Text>
        </Button>
      </Sheet>

      <Sheet open={closing} onClose={() => setClosing(false)} title="Close report">
        <Text className="font-semibold">Reason</Text>
        <FilterRow
          wrap
          options={CLOSE_REASONS.map((value) => ({ value, label: CLOSE_REASON_LABELS[value] }))}
          value={reason ?? ('' as CloseReason)}
          onChange={setReason}
        />
        <Text className="text-sm text-muted-foreground">
          {'The reason is for staff only. The reporter sees “Closed” and your note.'}
        </Text>
        <Field
          label="Note to the reporter (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={200}
          multiline
          className="min-h-20 py-3"
          textAlignVertical="top"
          hint={`${note.length}/200`}
        />
        <Button
          disabled={!reason || review.isPending}
          onPress={() =>
            reason &&
            submit({ action: 'close', closeReason: reason, reviewNote: note.trim() || undefined })
          }
        >
          <Text>Close report</Text>
        </Button>
      </Sheet>

      <ConfirmSheet
        open={linking}
        title={`Link this report to the active ${activeName} alert?`}
        message="The report is marked as raised to that alert. No new alert is sent."
        confirmText="Link to alert"
        busy={review.isPending}
        onConfirm={() => active && submit({ action: 'link', alertId: active.id })}
        onClose={() => setLinking(false)}
      />
    </Screen>
  );
}
