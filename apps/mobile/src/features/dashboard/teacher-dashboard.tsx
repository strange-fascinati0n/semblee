import {
  attentionRows,
  drillMinutes,
  formatDate,
  RosterResponse,
  type HomeCard,
  type TeacherDashboard,
} from '@semblee/shared';
import { useRouter, type Href } from 'expo-router';
import { ClipboardCheck, Footprints, School, TriangleAlert } from 'lucide-react-native';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useApi } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';
import { TodayCard, TrendCard } from './attendance-cards';
import { CardError, CardNote, DashCard } from './card';

/** Absent today or alerts off, from the same roster query My Class uses. */
function NeedsAttention({ classId }: { classId: string }) {
  const router = useRouter();
  const roster = useApi(['roster', classId], `/api/roster/${classId}`, RosterResponse);
  const rows = attentionRows(roster.data?.students ?? []);
  return (
    <DashCard title="Needs attention" icon={TriangleAlert}>
      {roster.isPending ? (
        <Loading inline />
      ) : !roster.data ? (
        <CardError onRetry={() => void roster.refetch()} />
      ) : rows.length === 0 ? (
        <CardNote>Everyone is present and has alerts on.</CardNote>
      ) : (
        <ListSection>
          {rows.map((row) => (
            <ListRow
              key={row.id}
              title={row.name}
              subtitle={row.reason}
              onPress={() => router.push(`/student/${row.id}`)}
            />
          ))}
        </ListSection>
      )}
    </DashCard>
  );
}

/** One teacher card: their own class, plus the school row. */
export function TeacherCard({ card, data }: { card: HomeCard; data: TeacherDashboard }) {
  const router = useRouter();
  const theme = useTheme();
  const own = data.class;

  switch (card) {
    case 'today':
      return own ? (
        <TodayCard today={own.today}>
          <Button variant="outline" icon={ClipboardCheck} onPress={() => router.push('/roll-call')}>
            <Text>Roll call</Text>
          </Button>
        </TodayCard>
      ) : null;
    case 'trend':
      return own ? <TrendCard trend={own.trend} /> : null;
    case 'attention':
      return own ? <NeedsAttention classId={own.id} /> : null;
    case 'last_drill': {
      const last = own?.lastDrill;
      return (
        <DashCard title="Last drill" icon={Footprints}>
          {last ? (
            <ListSection>
              <ListRow
                icon={Footprints}
                iconColor={theme.drill}
                title={`${last.confirmed}/${last.expected} confirmed${
                  last.medianArrivalMs === null
                    ? ''
                    : ` · median arrival ${drillMinutes(last.medianArrivalMs)} min`
                }`}
                subtitle={formatDate(last.endedAt)}
                onPress={() => router.push(`/drill/${last.id}` as Href)}
              />
            </ListSection>
          ) : (
            <Text className="font-semibold">No drills yet</Text>
          )}
        </DashCard>
      );
    }
    case 'no_class':
      return (
        <DashCard title="My class">
          <CardNote>You&apos;re not assigned a class yet. Ask an admin.</CardNote>
        </DashCard>
      );
    case 'school':
      return (
        <ListSection title="School">
          <ListRow
            title="School summary"
            subtitle={`${data.school.present} of ${data.school.students} present`}
            icon={School}
            iconColor={theme.tileTeal}
            onPress={() => router.push('/school' as Href)}
          />
        </ListSection>
      );
    default:
      return null;
  }
}
