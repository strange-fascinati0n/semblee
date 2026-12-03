import {
  ALERT_SEVERITIES,
  alertTemplates,
  ALERT_TYPE_LABELS,
  ALERT_TYPES,
  AlertCreatedResponse,
  alertTitle,
  alertDraftFromReport,
  HazardDetailResponse,
  hazardPlaceNames,
  MapResponse,
  SEVERITY_META,
  TEST_PREFIX,
  type AlertSeverity,
  type AlertType,
} from '@semblee/shared';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import {
  Building2,
  MessageSquareText,
  Siren,
  Gauge,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Callout } from '@/components/callout';
import { Field } from '@/components/field';
import { FilterRow } from '@/components/filter-row';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { SlideToSend } from '@/components/slide-to-send';
import { Text } from '@/components/ui/text';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

export default function AlertNew() {
  const router = useRouter();
  const theme = useTheme();
  const { data: me } = useMe();
  const templates = alertTemplates(me?.school.evacuationArea ?? 'school grounds');
  const map = useApi(['map'], '/api/plan', MapResponse);
  const [type, setType] = useState<AlertType>('fire');
  const [severity, setSeverity] = useState<AlertSeverity>('critical');
  const [message, setMessage] = useState('');
  const [target, setTarget] = useState('all');
  const [confirming, setConfirming] = useState(false);

  // Escalating a hazard report: start from its draft once, then everything stays editable.
  const { hazardReportId } = useLocalSearchParams<{ hazardReportId?: string }>();
  const source = useApi(
    ['hazard', hazardReportId],
    `/api/hazard-reports/${hazardReportId}`,
    HazardDetailResponse,
    { enabled: Boolean(hazardReportId) },
  );
  const report = source.data?.report ?? null;
  const [prefilled, setPrefilled] = useState(false);
  if (report && !prefilled && (map.data || map.isError)) {
    const plan = map.data?.plan ?? null;
    const names = hazardPlaceNames(plan, report.buildingId, report.levelId);
    const draft = alertDraftFromReport(report, names.buildingName, names.levelName);
    setType(draft.type);
    setSeverity(draft.severity);
    setMessage(draft.message);
    setTarget(names.buildingName && report.buildingId ? report.buildingId : 'all');
    setPrefilled(true);
  }

  const buildings = [
    { value: 'all', label: 'Whole school' },
    ...(map.data?.plan?.buildings ?? []).map((item) => ({ value: item.id, label: item.name })),
  ];

  const send = useSend(
    () =>
      api('/api/alerts', AlertCreatedResponse, {
        method: 'POST',
        body: {
          type,
          severity,
          message,
          targetBuildingId: target === 'all' ? null : target,
          hazardReportId: hazardReportId || undefined,
        },
      }),
    {
      success: ({ hazardLinked }) =>
        hazardLinked === false
          ? 'Alert sent. The report was already handled by another admin.'
          : 'Alert sent',
      onDone: ({ alert }) => {
        setConfirming(false);
        router.replace(`/alert/${alert.id}`);
      },
    },
  );

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Trigger alert' }} />
      {report ? (
        <Callout icon={TriangleAlert} title="From a hazard report">
          <Text numberOfLines={3}>
            {report.reporterName ? `${report.reporterName}: ${report.where}` : report.where}
          </Text>
        </Callout>
      ) : null}
      <Heading icon={Siren} text="Type" />
      <View className="flex-row flex-wrap gap-2">
        {ALERT_TYPES.map((item) => (
          <Pressable
            key={item}
            accessibilityRole="button"
            accessibilityState={{ selected: type === item }}
            onPress={() => {
              setType(item);
              setMessage('');
            }}
            className={cn(
              'min-h-16 min-w-[47%] flex-1 items-center justify-center rounded-xl border border-border bg-card',
              type === item && 'bg-primary',
            )}
          >
            <Text className={cn('text-lg font-bold', type === item && 'text-primary-foreground')}>
              {ALERT_TYPE_LABELS[item]}
            </Text>
          </Pressable>
        ))}
      </View>
      <Heading icon={Gauge} text="Severity" />
      <View className="flex-row gap-2">
        {ALERT_SEVERITIES.map((item) => {
          const meta = SEVERITY_META[item];
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              accessibilityState={{ selected: severity === item }}
              onPress={() => setSeverity(item)}
              className="min-h-16 flex-1 items-center justify-center rounded-xl"
              style={{
                backgroundColor: meta.background,
                borderWidth: severity === item ? 4 : 0,
                borderColor: theme.text,
              }}
            >
              <Text className="font-extrabold" style={{ color: meta.text }}>
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <Heading icon={MessageSquareText} text="Quick messages" />
      {templates[type].map((template) => (
        <Button
          key={template}
          variant="outline"
          className="h-auto py-2"
          onPress={() => setMessage(template)}
        >
          <Text className="text-left text-sm">{template}</Text>
        </Button>
      ))}
      <Field
        label="Message"
        value={message}
        onChangeText={setMessage}
        multiline
        maxLength={280}
        className="min-h-24 py-3"
        textAlignVertical="top"
        hint={`Before launch, messages start with "${TEST_PREFIX.trim()}". ${message.length}/280`}
      />
      <Heading icon={Building2} text="Building (optional)" />
      <FilterRow options={buildings} value={target} onChange={setTarget} />
      <Button
        size="lg"
        className="bg-emergency active:bg-emergency"
        disabled={!message.trim()}
        onPress={() => setConfirming(true)}
      >
        <Text className="font-extrabold text-white">Review</Text>
      </Button>
      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Send ${alertTitle(type, severity)
          .replace(' · ', ' ')
          .replace(/(\w+) (\w+)/, '$2 $1')} alert to everyone?`}
      >
        <Text>
          {TEST_PREFIX}
          {message}
        </Text>
        <SlideToSend disabled={send.isPending} onSend={() => send.mutate(undefined)} />
      </Sheet>
    </Screen>
  );
}

function Heading({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  const theme = useTheme();
  return (
    <View className="flex-row items-center gap-2">
      <Icon size={18} color={theme.text} />
      <Text accessibilityRole="header" className="flex-1 font-bold">
        {text}
      </Text>
    </View>
  );
}
