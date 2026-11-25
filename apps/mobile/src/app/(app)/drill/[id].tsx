import {
  describeCurve,
  DRILL_STATE_LABELS,
  DrillReportResponse,
  formatDateTime,
  formatDuration,
  type DrillReport,
} from '@semblee/shared';
import { Stack, useLocalSearchParams } from 'expo-router';
import {
  BellRing,
  Building2,
  ChartLine,
  ClipboardList,
  GraduationCap,
  UserX,
  type LucideIcon,
} from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Line, Polyline } from 'react-native-svg';
import { Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/states';
import { Text } from '@/components/ui/text';
import { useApi } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';

const CHART_HEIGHT = 160;

const time = (ms: number | null) => (ms === null ? 'None' : formatDuration(ms));
const minutes = (ms: number) => `${Math.max(0, Math.round(ms / 60_000))} min`;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="min-w-[45%] flex-1 gap-1 rounded-card border border-border bg-card p-3">
      <Text className="text-xl font-extrabold">{value}</Text>
      <Text className="text-sm text-muted-foreground">{label}</Text>
    </View>
  );
}

function Section({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View className="gap-2 rounded-card border border-border bg-card p-4">
      <View className="flex-row items-center gap-2">
        <Icon size={20} color={theme.text} />
        <Text accessibilityRole="header" className="flex-1 text-lg font-bold">
          {title}
        </Text>
      </View>
      {children}
    </View>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row flex-wrap justify-between gap-x-3">
      <Text className="flex-1">{label}</Text>
      <Text className="font-semibold">{value}</Text>
    </View>
  );
}

/** Students over time as two step lines: their own arrival, and the adviser's check. */
function Curve({ report }: { report: DrillReport }) {
  const theme = useTheme();
  const [width, setWidth] = useState(0);
  const { reached, confirmed } = report.curve;
  const expected = Math.max(1, report.headline.expected);
  const span = Math.max(report.headline.durationMs, reached.at(-1) ?? 0, confirmed.at(-1) ?? 0, 1);
  const x = (ms: number) => (ms / span) * width;
  const y = (count: number) => CHART_HEIGHT - (count / expected) * CHART_HEIGHT;
  const steps = (times: number[]) => {
    const points = [`0,${y(0)}`];
    times.forEach((ms, index) => {
      points.push(`${x(ms)},${y(index)}`, `${x(ms)},${y(index + 1)}`);
    });
    points.push(`${width},${y(times.length)}`);
    return points.join(' ');
  };

  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        <View className="justify-between" accessibilityElementsHidden>
          <Text className="text-xs text-muted-foreground">{report.headline.expected}</Text>
          <Text className="text-xs text-muted-foreground">0</Text>
        </View>
        <View
          className="flex-1"
          style={{ height: CHART_HEIGHT }}
          onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
          accessible
          accessibilityLabel={describeCurve(report)}
        >
          {width > 0 ? (
            <Svg width={width} height={CHART_HEIGHT}>
              <Line x1={0} y1={CHART_HEIGHT} x2={width} y2={CHART_HEIGHT} stroke={theme.border} />
              <Line x1={0} y1={0} x2={width} y2={0} stroke={theme.border} strokeDasharray="4 4" />
              <Polyline
                points={steps(reached)}
                fill="none"
                stroke={theme.drillLine}
                strokeWidth={3}
              />
              <Polyline
                points={steps(confirmed)}
                fill="none"
                stroke={theme.text}
                strokeWidth={2}
                strokeDasharray="6 4"
              />
            </Svg>
          ) : null}
        </View>
      </View>
      <View className="flex-row justify-between" accessibilityElementsHidden>
        <Text className="text-xs text-muted-foreground">0 min</Text>
        <Text className="text-xs text-muted-foreground">{minutes(span)}</Text>
      </View>
      <View className="flex-row flex-wrap gap-x-4 gap-y-1" accessibilityElementsHidden>
        <View className="flex-row items-center gap-2">
          <View style={{ width: 20, height: 3, backgroundColor: theme.drillLine }} />
          <Text className="text-sm">Reached (their own tap)</Text>
        </View>
        <View className="flex-row items-center gap-2">
          <View
            style={{
              width: 20,
              height: 0,
              borderTopWidth: 2,
              borderStyle: 'dashed',
              borderColor: theme.text,
            }}
          />
          <Text className="text-sm">Confirmed by an adviser</Text>
        </View>
      </View>
      <Text className="text-sm text-muted-foreground">{describeCurve(report)}</Text>
    </View>
  );
}

export default function DrillReportScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useApi(['drill-report', id], `/api/drills/${id}/report`, DrillReportResponse);

  if (query.isPending) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Drill report' }} />
        <Loading />
      </Screen>
    );
  }
  if (!query.data) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Drill report' }} />
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </Screen>
    );
  }

  const report = query.data.report;
  const { headline, quality, notifications, notAccounted } = report;
  const n = notifications;

  return (
    <Screen scroll refreshing={query.isRefetching} onRefresh={() => void query.refetch()}>
      <Stack.Screen options={{ title: `Drill report · ${report.drill.title}` }} />

      <View className="gap-1">
        <Text className="text-lg font-bold">
          {report.drill.title} · {DRILL_STATE_LABELS[report.drill.state]}
        </Text>
        <Text className="text-muted-foreground">
          {formatDateTime(report.drill.startedAt)} · ran {formatDuration(headline.durationMs)}
        </Text>
        {report.drill.endedAutomatically ? (
          <Text className="text-muted-foreground">
            Ended automatically after 2 hours, so it was probably left on by mistake.
          </Text>
        ) : null}
        {report.drill.rebuilt ? (
          <Text className="text-muted-foreground">
            Rebuilt later from saved records, not frozen when it ended. Class lists may have changed
            since.
          </Text>
        ) : null}
      </View>

      <View className="flex-row flex-wrap gap-2">
        <Stat label="Accounted for" value={`${headline.confirmed} of ${headline.expected}`} />
        <Stat label="Reached" value={`${headline.reached} of ${headline.expected}`} />
        <Stat label="First arrival" value={time(headline.firstArrivalMs)} />
        <Stat label="Typical arrival" value={time(headline.medianArrivalMs)} />
        <Stat label="Slowest arrival" value={time(headline.slowestArrivalMs)} />
        <Stat
          label="Everyone accounted for in"
          value={headline.allAccountedMs === null ? 'Not everyone' : time(headline.allAccountedMs)}
        />
      </View>

      <Section title="Arrivals over time" icon={ChartLine}>
        <Curve report={report} />
      </Section>

      <Section title="By class" icon={GraduationCap}>
        {report.byClass.map((item) => (
          <View key={item.id} className="gap-0.5">
            <Text className="font-semibold">{item.name}</Text>
            <Text className="text-sm text-muted-foreground">
              {item.confirmed} of {item.expected} confirmed · {item.reached} reached · typical
              arrival {time(item.medianArrivalMs)}
            </Text>
          </View>
        ))}
      </Section>

      <Section title="By home-room floor" icon={Building2}>
        {report.byPlace.map((item) => (
          <View key={item.place ?? 'none'} className="gap-0.5">
            <Text className="font-semibold">{item.place ?? 'Home room not set'}</Text>
            <Text className="text-sm text-muted-foreground">
              {item.confirmed} of {item.expected} confirmed · {item.reached} reached
            </Text>
          </View>
        ))}
        <Text className="text-sm text-muted-foreground">
          Grouped by where each class’s home room is on the floor plan, not where students were.
        </Text>
      </Section>

      <Section title="Not accounted for" icon={UserX}>
        {notAccounted.people.length === 0 && notAccounted.hiddenCount === 0 ? (
          <Text>Everyone expected was confirmed.</Text>
        ) : null}
        {notAccounted.people.map((person) => (
          <Text key={person.id}>
            {person.name} · {person.className}
          </Text>
        ))}
        {notAccounted.hiddenCount > 0 ? (
          <Text className="text-muted-foreground">
            Plus {notAccounted.hiddenCount} in other classes.
          </Text>
        ) : null}
      </Section>

      <Section title="Drill notification" icon={BellRing}>
        <Row label="Sent to phones" value={String(n.phones)} />
        <Row label="Accepted by Expo" value={String(n.accepted)} />
        <Row label="Handed to the phone service" value={String(n.delivered)} />
        <Row label="Phones that reported getting it" value={String(n.received)} />
        <Row label="Opened" value={String(n.opened)} />
        <Row label="Typical time to reach a phone" value={time(n.medianReceiveMs)} />
        <Text className="text-sm text-muted-foreground">
          These are what phones reported back. A phone that got it with the app fully closed may not
          report it, so the real number can be higher. Delivery is never guaranteed.
        </Text>
      </Section>

      <Section title="Data quality" icon={ClipboardList}>
        <Row label="Taps sent late (phone was offline)" value={String(quality.sentLate)} />
        <Row label="Confirmed without their own tap" value={String(quality.confirmedWithoutTap)} />
        <Row label="Tapped but never confirmed" value={String(quality.tappedNotConfirmed)} />
        <Row label="No phone registered" value={String(quality.noPhone)} />
        <Row label="Absent today, not expected" value={String(quality.absent)} />
        <Row label="Rooms cleared" value={`${quality.roomsCleared} of ${quality.roomsTotal}`} />
      </Section>
    </Screen>
  );
}
