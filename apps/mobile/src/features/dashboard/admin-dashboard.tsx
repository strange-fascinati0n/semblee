import {
  ALERT_TYPE_LABELS,
  drillBars,
  formatDate,
  SEVERITY_META,
  type AdminDashboard,
  type HomeCard,
} from '@semblee/shared';
import { useRouter, type Href } from 'expo-router';
import { BellOff, Footprints, Inbox, School, Siren, TriangleAlert } from 'lucide-react-native';
import { Text } from '@/components/ui/text';
import { ALERT_ICONS } from '@/components/alert-icons';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { STATUS_ICONS } from '@/components/status-chip';
import { useLive } from '@/lib/live';
import { useTheme } from '@/lib/theme';
import { TodayCard, TrendCard } from './attendance-cards';
import { Bars } from './charts/bars';
import { CardNote, DashCard } from './card';
import { DataTable } from './table';

const plural = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** One admin card; counts only, no student names. */
export function AdminCard({ card, data }: { card: HomeCard; data: AdminDashboard }) {
  const router = useRouter();
  const theme = useTheme();
  const { live } = useLive();

  switch (card) {
    case 'today':
      return <TodayCard today={data.today} byGrade={data.byGrade} />;
    case 'trend':
      return <TrendCard trend={data.trend} />;
    case 'classes':
      return (
        <DashCard title="Classes" icon={School}>
          <DataTable
            nameLabel="Class"
            columns={[
              { key: 'present', label: 'Present', icon: STATUS_ICONS.present },
              { key: 'absent', label: 'Absent', icon: STATUS_ICONS.absent },
              { key: 'unmarked', label: 'Unmarked', icon: STATUS_ICONS.unmarked },
              { key: 'alertsOff', label: 'Alerts off', icon: BellOff },
            ]}
            rows={data.classes.map((item) => ({
              id: item.id,
              name: item.name,
              values: {
                present: item.present,
                absent: item.absent,
                unmarked: item.unmarked,
                alertsOff: item.alertsOff,
              },
              onPress: () => router.push(`/class/${item.id}`),
            }))}
          />
        </DashCard>
      );
    case 'drills': {
      const bars = drillBars(data.drills);
      return (
        <DashCard title={`Drills · last ${bars.length || 6}`} icon={Footprints}>
          {bars.length === 0 ? (
            <>
              <Text className="font-semibold">No drills yet</Text>
              <CardNote>Start one from Drills.</CardNote>
            </>
          ) : (
            <>
              <CardNote>
                Minutes until everyone was accounted for. Tap a bar for its report.
              </CardNote>
              <Bars bars={bars} onPress={(id) => router.push(`/drill/${id}` as Href)} />
            </>
          )}
        </DashCard>
      );
    }
    case 'alerts': {
      const last = data.alerts.last;
      const month = `${data.alerts.thisMonth} this month${
        data.alerts.cancelledThisMonth
          ? ` · ${plural(data.alerts.cancelledThisMonth, 'false alarm')}`
          : ''
      }`;
      return (
        <DashCard title="Alerts" icon={Siren}>
          {last ? (
            <ListSection>
              <ListRow
                icon={ALERT_ICONS[last.type]}
                iconColor={last.state === 'active' ? theme.red : theme.tileGray}
                title={`${ALERT_TYPE_LABELS[last.type]} · ${SEVERITY_META[last.severity].label} · ${formatDate(last.startedAt)}`}
                subtitle={
                  last.sent > 0
                    ? `${Math.round((last.received / last.sent) * 100)}% received (${last.received} of ${last.sent} phones)`
                    : 'No phones were sent this alert'
                }
                onPress={() => router.push(`/alert/${last.id}`)}
              />
            </ListSection>
          ) : (
            <Text className="font-semibold">No alerts yet</Text>
          )}
          <CardNote>{month}</CardNote>
        </DashCard>
      );
    }
    case 'hazards': {
      const open = live?.pendingHazards ?? 0;
      return (
        <ListSection>
          <ListRow
            title={`${plural(open, 'open hazard report')}`}
            icon={TriangleAlert}
            iconColor={theme.orangeStrong}
            value="Review"
            onPress={() => router.push('/hazards' as Href)}
          />
        </ListSection>
      );
    }
    case 'requests': {
      const pending = live?.pendingRequests ?? 0;
      return (
        <ListSection>
          <ListRow
            title={plural(pending, 'request')}
            icon={Inbox}
            iconColor={theme.tilePurple}
            onPress={() => router.push('/requests')}
          />
        </ListSection>
      );
    }
    case 'counts':
      return (
        <Text className="px-1 text-sm text-muted-foreground">
          {plural(data.counts.teachers, 'teacher')} ·{' '}
          {plural(data.counts.classes, 'class', 'classes')} ·{' '}
          {plural(data.counts.students, 'student')}
        </Text>
      );
    default:
      return null;
  }
}
