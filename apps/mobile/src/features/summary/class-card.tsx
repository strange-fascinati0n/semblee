import {
  STATUS_LABELS,
  SUMMARY_ORDER,
  type AlertCounts,
  type CalmCounts,
  type SummaryClass,
} from '@semblee/shared';
import {
  BriefcaseMedical,
  ChevronRight,
  GraduationCap,
  TriangleAlert,
  User,
  Users,
} from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { IconTile } from '@/components/list-row';
import { statusColor } from '@/components/status-chip';
import { AnimatedPressable, MotionView } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { layoutTransition } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

const COUNT_LABELS: Record<(typeof SUMMARY_ORDER)[number], string> = {
  missing: 'Missing',
  needs_help: 'Help',
  overdue: 'Overdue',
  safe: 'Safe',
  unknown: 'Unknown',
  absent: 'Absent',
};

const GROW = { duration: 400, reduceMotion: ReduceMotion.System };

/** Grows from 0 on first show; later count changes slide each segment to its new width. */
function Bar({ counts }: { counts: AlertCounts }) {
  const theme = useTheme();
  const grow = useSharedValue(0);
  useEffect(() => {
    grow.set(withTiming(1, GROW));
  }, [grow]);
  const width = useAnimatedStyle(() => ({ width: `${grow.value * 100}%` }));
  const total = SUMMARY_ORDER.reduce((sum, key) => sum + counts[key], 0);
  if (total === 0) return null;
  return (
    <View className="h-3 overflow-hidden rounded-full" accessibilityElementsHidden>
      <MotionView className="h-3 flex-row" style={width}>
        {SUMMARY_ORDER.filter((key) => counts[key] > 0).map((key) => (
          <MotionView
            key={key}
            layout={layoutTransition}
            style={{ flex: counts[key], backgroundColor: statusColor(key, theme) }}
          />
        ))}
      </MotionView>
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
  staff,
}: {
  title: string;
  alert: AlertCounts | null;
  calm: CalmCounts | null;
  staff?: boolean;
}) {
  const theme = useTheme();
  return (
    <View className="gap-2 rounded-card border border-border bg-card p-4">
      <View className="flex-row items-center gap-3">
        <IconTile icon={staff ? BriefcaseMedical : Users} color={theme.tileTeal} />
        <Text className="flex-1 font-bold">{title}</Text>
      </View>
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
    <AnimatedPressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-12 gap-2 rounded-card border border-border bg-card p-4 active:bg-accent"
      style={missing > 0 ? { borderWidth: 2, borderColor: theme.red } : undefined}
    >
      <View className="flex-row items-center gap-3">
        <IconTile icon={GraduationCap} color={theme.tileTeal} />
        <View className="flex-1 gap-0.5">
          <Text className="font-bold">{item.name}</Text>
          {item.adviserName ? (
            <View className="flex-row items-center gap-1">
              <User size={14} color={theme.muted} />
              <Text className="flex-1 text-sm text-muted-foreground">{item.adviserName}</Text>
            </View>
          ) : null}
        </View>
        <ChevronRight size={20} color={theme.muted} />
      </View>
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
    </AnimatedPressable>
  );
}
