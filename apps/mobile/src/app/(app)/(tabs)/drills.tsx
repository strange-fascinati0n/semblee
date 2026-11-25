import {
  ClassListResponse,
  DRILL_STATE_LABELS,
  distinctRoomLabels,
  DrillListResponse,
  isClearableRoom,
  formatDateTime,
  formatDuration,
  OkResponse,
  type DrillView,
} from '@semblee/shared';
import { useRouter, type Href } from 'expo-router';
import { Footprints } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { FilterRow } from '@/components/filter-row';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useMap } from '@/features/plan/use-map';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

const WHITE = { color: '#FFFFFF' };
const STATE_TEXT = { waiting: 'Not yet', reached: 'Reached', confirmed: 'Confirmed' };

type Start = { scope: 'school' | 'class'; classId: string | null; name: string };

function Rooms({ drill }: { drill: DrillView }) {
  const { plan } = useMap();
  const levels = plan?.buildings.flatMap((building) => building.levels) ?? [];
  const [levelId, setLevelId] = useState<string | null>(null);
  const level = levels.find((item) => item.id === levelId) ?? levels[0];
  const mark = useSend((input: { levelId: string; roomId: string; cleared: boolean }) =>
    api(`/api/drills/${drill.id}/rooms`, OkResponse, { method: 'POST', body: input }),
  );
  if (!level) return null;
  const rooms = level.rooms.filter((room) => isClearableRoom(room.type));
  const labels = distinctRoomLabels(rooms);
  const numbered = rooms.some((room) => labels.get(room.id) !== room.name);
  return (
    <View className="gap-2">
      <Text className="font-bold">Rooms cleared · {drill.rooms.length}</Text>
      <FilterRow
        options={levels.map((item) => ({ value: item.id, label: item.name }))}
        value={level.id}
        onChange={setLevelId}
      />
      {numbered ? (
        <Text className="text-sm text-muted-foreground">
          Rooms with the same name are numbered left to right, as on the map.
        </Text>
      ) : null}
      <View className="flex-row flex-wrap gap-2">
        {rooms.map((room) => {
          const label = labels.get(room.id) ?? room.name;
          const cleared = drill.rooms.some(
            (item) => item.levelId === level.id && item.roomId === room.id,
          );
          return (
            <Button
              key={room.id}
              size="sm"
              variant={cleared ? 'drill' : 'outline'}
              accessibilityLabel={`${label}, ${cleared ? 'cleared' : 'not cleared'}`}
              disabled={mark.isPending}
              onPress={() => mark.mutate({ levelId: level.id, roomId: room.id, cleared: !cleared })}
            >
              <Text>
                {cleared ? '✓ ' : ''}
                {label}
              </Text>
            </Button>
          );
        })}
      </View>
    </View>
  );
}

function RunningDrill({ drill }: { drill: DrillView }) {
  const theme = useTheme();
  const [ending, setEnding] = useState(false);
  const confirm = useSend((input: { studentId: string; confirmed: boolean }) =>
    api(`/api/drills/${drill.id}/confirm`, OkResponse, { method: 'POST', body: input }),
  );
  const end = useSend(
    () => api(`/api/drills/${drill.id}/end`, OkResponse, { method: 'POST', body: {} }),
    { success: 'Drill ended', onDone: () => setEnding(false) },
  );
  const { expected, reached, confirmed } = drill.progress;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const elapsed = now - new Date(drill.startedAt).getTime();

  return (
    <View className="gap-3 rounded-card border border-border bg-card p-4">
      <View className="gap-1 rounded-lg p-3" style={{ backgroundColor: theme.drill }}>
        <Text className="text-lg font-extrabold" style={WHITE}>
          DRILL · {drill.scope === 'school' ? 'Whole school' : drill.className}
        </Text>
        <Text style={WHITE}>Running for {formatDuration(elapsed)}</Text>
      </View>
      <Text className="font-bold">
        {confirmed} of {expected} confirmed · {reached} reached
      </Text>
      {drill.classes.length > 1
        ? drill.classes.map((item) => (
            <Text key={item.id} className="text-muted-foreground">
              {item.name}: {item.confirmed} of {item.expected} confirmed · {item.reached} reached
            </Text>
          ))
        : null}

      {drill.students.map((student) => (
        <View key={student.id} className="flex-row items-center gap-2">
          <View className="flex-1">
            <Text className="font-semibold">{student.name}</Text>
            <Text className="text-sm text-muted-foreground">
              {STATE_TEXT[student.state]}
              {student.lateSync ? ' · sent late' : ''}
            </Text>
          </View>
          <Button
            size="sm"
            variant={student.state === 'confirmed' ? 'outline' : 'drill'}
            disabled={confirm.isPending}
            accessibilityLabel={`${student.state === 'confirmed' ? 'Undo' : 'Confirm'} ${student.name}`}
            onPress={() =>
              confirm.mutate({
                studentId: student.id,
                confirmed: student.state !== 'confirmed',
              })
            }
          >
            <Text>{student.state === 'confirmed' ? 'Undo' : 'Confirm'}</Text>
          </Button>
        </View>
      ))}

      <Rooms drill={drill} />

      {drill.canEnd ? (
        <Button variant="outline" onPress={() => setEnding(true)}>
          <Text>End drill</Text>
        </Button>
      ) : null}
      <ConfirmSheet
        open={ending}
        title="End this drill now?"
        message={`${confirmed} of ${expected} students are confirmed. This is saved as ended early.`}
        confirmText="End drill"
        drill
        busy={end.isPending}
        onConfirm={() => end.mutate(undefined)}
        onClose={() => setEnding(false)}
      />
    </View>
  );
}

export default function Drills() {
  const theme = useTheme();
  const router = useRouter();
  const { data: me } = useMe();
  const { live } = useLive();
  const list = useApi(['drills'], '/api/drills', DrillListResponse, { refetchInterval: 10_000 });
  const isAdmin = me?.role === 'admin';
  const classes = useApi(['classes'], '/api/classes', ClassListResponse, { enabled: isAdmin });
  const [starting, setStarting] = useState<Start | null>(null);
  const start = useSend(
    (input: Start) =>
      api('/api/drills', OkResponse.partial(), {
        method: 'POST',
        body: { scope: input.scope, classId: input.classId },
      }),
    { success: 'Drill started', onDone: () => setStarting(null) },
  );

  if (list.isPending) {
    return (
      <Screen title="Drills">
        <Loading />
      </Screen>
    );
  }
  if (!list.data) {
    return (
      <Screen title="Drills">
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </Screen>
    );
  }
  const { active, history } = list.data;
  const alertActive = live?.alert?.state === 'active';
  const schoolRunning = active.some((drill) => drill.scope === 'school');
  const classIsRunning = (id: string | null | undefined) =>
    schoolRunning || active.some((drill) => drill.classes.some((item) => item.id === id));

  return (
    <Screen scroll title="Drills">
      {active.map((drill) => (
        <RunningDrill key={drill.id} drill={drill} />
      ))}

      {alertActive ? (
        <Text className="text-muted-foreground">
          A real alert is active. Drills can’t start until it ends.
        </Text>
      ) : schoolRunning ? null : isAdmin ? (
        <View className="gap-2">
          <Button
            variant="drill"
            icon={Footprints}
            iconColor="#FFFFFF"
            onPress={() =>
              setStarting({ scope: 'school', classId: null, name: 'the whole school' })
            }
          >
            <Text style={WHITE}>Start school drill</Text>
          </Button>
          {classes.data?.classes
            .filter((item) => !classIsRunning(item.id))
            .map((item) => (
              <Button
                key={item.id}
                variant="outline"
                onPress={() => setStarting({ scope: 'class', classId: item.id, name: item.name })}
              >
                <Text>Start drill for {item.name}</Text>
              </Button>
            ))}
        </View>
      ) : me?.classId && !classIsRunning(me.classId) ? (
        <Button
          variant="drill"
          icon={Footprints}
          iconColor="#FFFFFF"
          onPress={() =>
            setStarting({
              scope: 'class',
              classId: me.classId,
              name: me.className ?? 'your class',
            })
          }
        >
          <Text style={WHITE}>Start drill for my class</Text>
        </Button>
      ) : null}

      {history.length === 0 ? (
        <Empty title="No drills yet" icon={Footprints} hint="Finished drills appear here." />
      ) : (
        <ListSection title="Past drills">
          {history.map((item) => {
            const duration = item.endedAt
              ? ` · ${formatDuration(
                  new Date(item.endedAt).getTime() - new Date(item.startedAt).getTime(),
                )}`
              : '';
            const counts =
              item.expected === null ? '' : `\n${item.confirmed} of ${item.expected} accounted for`;
            return (
              <ListRow
                key={item.id}
                icon={Footprints}
                iconColor={theme.drill}
                title={`${item.scope === 'school' ? 'Whole school' : item.className} · ${
                  DRILL_STATE_LABELS[item.state]
                }`}
                subtitle={`${formatDateTime(item.startedAt)}${duration}${counts}`}
                onPress={() => router.push(`/drill/${item.id}` as Href)}
              />
            );
          })}
        </ListSection>
      )}

      <ConfirmSheet
        open={Boolean(starting)}
        title={`Start a drill for ${starting?.name}?`}
        message="Everyone in it gets a notification. It starts right away."
        confirmText="Start drill"
        drill
        busy={start.isPending}
        onConfirm={() => starting && start.mutate(starting)}
        onClose={() => setStarting(null)}
      />
    </Screen>
  );
}
