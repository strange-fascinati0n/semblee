import { DrillListResponse } from '@semblee/shared';
import { useRouter, type Href } from 'expo-router';
import { Footprints, School } from 'lucide-react-native';
import { View } from 'react-native';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Empty } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

const WHITE = { color: '#FFFFFF' };

/**
 * First on Home while a drill runs; always drill blue. The drill banner above stays the link
 * to Drills, so this card only adds what the banner lacks.
 */
export function DrillRunningCard() {
  const theme = useTheme();
  const router = useRouter();
  const { data: me } = useMe();
  const { live } = useLive();
  const isStudent = me?.role === 'student';
  const drills = useApi(['drills'], '/api/drills', DrillListResponse, {
    enabled: !isStudent,
    refetchInterval: 10_000,
  });
  const drill = live?.drill;
  if (!drill) return null;
  const place = drill.scope === 'school' ? 'Whole school' : (drill.className ?? 'Class drill');

  if (isStudent) {
    return (
      <View className="gap-2 rounded-xl p-4" style={{ backgroundColor: theme.drill }}>
        <View className="flex-row items-center gap-2">
          <Footprints size={20} color="#FFFFFF" />
          <Text className="flex-1 text-lg font-bold" style={WHITE}>
            Drill: walk to {me?.school.evacuationArea ?? 'the evacuation area'}
          </Text>
        </View>
        <Button
          className="self-start bg-white active:bg-white"
          onPress={() => router.navigate('/map' as Href)}
          accessibilityLabel="Open the map"
        >
          <Text style={{ color: theme.drill }}>Map ›</Text>
        </Button>
      </View>
    );
  }

  const running =
    drills.data?.active.find((item) => item.id === drill.id) ?? drills.data?.active[0];
  const progress = running
    ? ` · ${running.progress.reached}/${running.progress.expected} reached · ${running.progress.confirmed} confirmed`
    : '';
  return (
    <View
      className="flex-row items-center gap-2 rounded-xl p-4"
      style={{ backgroundColor: theme.drill }}
      accessible
    >
      <Footprints size={20} color="#FFFFFF" />
      <Text className="flex-1 font-bold" style={WHITE}>
        Drill running · {place}
        {progress}
      </Text>
    </View>
  );
}

/** "School summary ›": today's whole-school list, a stack screen for every role. */
export function SchoolSummaryLink() {
  const router = useRouter();
  const theme = useTheme();
  return (
    <ListSection>
      <ListRow
        title="School summary"
        icon={School}
        iconColor={theme.tileTeal}
        onPress={() => router.push('/school' as Href)}
      />
    </ListSection>
  );
}

export function NoClassesCard() {
  const router = useRouter();
  return (
    <Empty title="No classes yet" icon={School} hint="Add a teacher to create the first class.">
      <Button onPress={() => router.push('/teachers')}>
        <Text>+ Teacher</Text>
      </Button>
    </Empty>
  );
}
