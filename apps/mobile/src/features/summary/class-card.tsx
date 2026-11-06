import {
  STATUS_LABELS,
  SUMMARY_ORDER,
  type AlertCounts,
  type CalmCounts,
  type SummaryClass,
} from '@semblee/shared';
import { TriangleAlert } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { statusColor } from '@/components/status-chip';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

const COUNT_LABELS: Record<(typeof SUMMARY_ORDER)[number], string> = {
  missing: 'Missing',
  needs_help: 'Help',
  overdue: 'Overdue',
  safe: 'Safe',
  unknown: 'Unknown',
  absent: 'Absent',
};

function Bar({ counts }: { counts: AlertCounts }) {
  const theme = useTheme();
  const total = SUMMARY_ORDER.reduce((sum, key) => sum + counts[key], 0);
  if (total === 0) return null;
  return (
    <View className="h-3 flex-row overflow-hidden rounded-full" accessibilityElementsHidden>
      {SUMMARY_ORDER.filter((key) => counts[key] > 0).map((key) => (
        <View key={key} style={{ flex: counts[key], backgroundColor: statusColor(key, theme) }} />
      ))}
    </View>
  );
}

function CountText({ counts }: { counts: AlertCounts }) {
  const parts = SUMMARY_ORDER.filter((key) => counts[key] > 0).map(
    (key) => `${counts[key]} ${COUNT_LABELS[key]}`,
  );
  return <Text className="text-sm">{parts.length > 0 ? parts.join(' · ') : 'No students'}</Text>;
}

function CalmText({ calm }: { calm: CalmCounts }) {
  return (
    <Text className="text-sm">
      {calm.present} Present · {calm.absent} Absent · {calm.unmarked} Unmarked
    </Text>
  );
}

export function TotalsRow({
  title,
  alert,
  calm,
}: {
  title: string;
  alert: AlertCounts | null;
  calm: CalmCounts | null;
}) {
  return (
    <View className="gap-2 rounded-xl bg-card p-4">
      <Text className="font-bold">{title}</Text>
      {alert ? (
        <>
          <Bar counts={alert} />
          <CountText counts={alert} />
        </>
      ) : calm ? (
        <CalmText calm={calm} />
      ) : null}
    </View>
  );
}

export function ClassCard({ item, onPress }: { item: SummaryClass; onPress: () => void }) {
  const theme = useTheme();
  const missing = item.alert?.missing ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-12 gap-2 rounded-xl bg-card p-4"
      style={missing > 0 ? { borderWidth: 2, borderColor: theme.red } : undefined}
    >
      <Text className="font-bold">
        {item.name}
        {item.adviserName ? ` · ${item.adviserName}` : ''}
      </Text>
      {item.studentCount === 0 ? (
        <Text className="text-sm text-muted-foreground">No students yet</Text>
      ) : item.alert ? (
        <>
          <Bar counts={item.alert} />
          <CountText counts={item.alert} />
        </>
      ) : (
        <CalmText calm={item.calm} />
      )}
      {missing > 0 ? (
        <View className="flex-row items-center gap-1">
          <TriangleAlert size={16} color={theme.danger} />
          <Text className="font-bold" style={{ color: theme.danger }}>
            {missing} {STATUS_LABELS.missing}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
