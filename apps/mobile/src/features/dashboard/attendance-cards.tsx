import {
  formatDate,
  manilaDateKey,
  type GradeCounts,
  type TodayCounts,
  type TrendPoint,
} from '@semblee/shared';
import { CalendarCheck, TrendingUp } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/lib/theme';
import { Donut } from './charts/donut';
import { StackedBars } from './charts/stacked-bars';
import { TrendLine } from './charts/trend-line';
import { CardNote, DashCard, LegendItem } from './card';
import { Text } from '@/components/ui/text';

/** Month and day only, for chart labels. */
const shortDate = (key: string) => formatDate(`${key}T04:00:00Z`).replace(/, \d{4}$/, '');

/** TODAY: donut with labelled numbers, optional per-grade bars and extra controls. */
export function TodayCard({
  today,
  byGrade,
  children,
}: {
  today: TodayCounts;
  byGrade?: GradeCounts[];
  children?: ReactNode;
}) {
  const theme = useTheme();
  const colors = { present: theme.green, absent: theme.chipGray, unmarked: theme.border };
  const label = `Today: ${today.present} present, ${today.absent} absent, ${today.unmarked} unmarked of ${today.students} students.`;
  const noneMarked = today.present + today.absent === 0;
  return (
    <DashCard title="Today" icon={CalendarCheck}>
      <View className="flex-row flex-wrap items-center gap-4">
        <Donut
          accessibilityLabel={label}
          segments={[
            { value: today.present, color: colors.present },
            { value: today.absent, color: colors.absent },
            { value: today.unmarked, color: colors.unmarked },
          ]}
        />
        <View className="min-w-32 flex-1 gap-1">
          <LegendItem color={colors.present} value={today.present} label="Present" />
          <LegendItem color={colors.absent} value={today.absent} label="Absent" />
          <LegendItem color={colors.unmarked} value={today.unmarked} label="Unmarked" />
        </View>
      </View>
      {noneMarked ? <CardNote>No attendance marked yet today.</CardNote> : null}
      {byGrade && byGrade.length > 0 ? (
        <StackedBars
          accessibilityLabel={byGrade
            .map(
              (row) =>
                `Grade ${row.grade}: ${row.present} present, ${row.absent} absent, ${row.unmarked} unmarked`,
            )
            .join('. ')}
          bars={byGrade.map((row) => ({
            label: `G${row.grade}`,
            caption: `${row.present}/${row.present + row.absent + row.unmarked}`,
            segments: [
              { value: row.present, color: colors.present },
              { value: row.absent, color: colors.absent },
              { value: row.unmarked, color: colors.unmarked },
            ],
          }))}
        />
      ) : null}
      {children}
    </DashCard>
  );
}

/** ATTENDANCE · 10 DAYS: the rate per school day, latest rate in words. */
export function TrendCard({ trend }: { trend: TrendPoint[] }) {
  const latest = trend.at(-1);
  const today = manilaDateKey(new Date());
  return (
    <DashCard title="Attendance · 10 days" icon={TrendingUp}>
      {trend.length === 0 || !latest ? (
        <CardNote>No attendance marked in the last 10 school days.</CardNote>
      ) : (
        <>
          <Text className="text-lg font-bold">
            {latest.rate === null ? '–' : `${latest.rate}%`}{' '}
            {latest.date === today ? 'today' : `on ${shortDate(latest.date)}`}
          </Text>
          <TrendLine
            accessibilityLabel={`Attendance rate over ${trend.length} school days: ${trend
              .map((point) => `${shortDate(point.date)} ${point.rate ?? 0}%`)
              .join(', ')}.`}
            points={trend.map((point) => ({ label: shortDate(point.date), value: point.rate }))}
          />
        </>
      )}
    </DashCard>
  );
}
