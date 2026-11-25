import { Send } from 'lucide-react-native';
import {
  can,
  findRoomAt,
  findRoute,
  type FloorPlan,
  type Route,
  type RoutePlace,
  nearestPin,
  OkResponse,
  ROOM_TYPE_LABELS,
  type PinItem,
  type Point,
} from '@semblee/shared';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Circle, G, Polyline, Text as SvgText } from 'react-native-svg';
import { toast } from 'sonner-native';
import { z } from 'zod';
import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { FloorCanvas, type CanvasPin } from '@/features/plan/floor-canvas';
import { LegendSheet } from '@/features/plan/legend';
import { LevelSwitcher } from '@/features/plan/level-switcher';
import { useMap } from '@/features/plan/use-map';
import { api } from '@/lib/api';
import { useSend } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

let lastRoute: { key: string; route: Route } | null = null;

/** Finding a route is slow on a budget phone, and the map re-renders on every poll. */
function routeFor(plan: FloorPlan, version: number | null, from: RoutePlace, to: RoutePlace) {
  const key = JSON.stringify([version, from.levelId, from.x, from.y, to.levelId, to.x, to.y]);
  if (lastRoute?.key !== key) lastRoute = { key, route: findRoute(plan, from, to) };
  return lastRoute.route;
}

type Mode = 'view' | 'share' | 'meetup';

const LocationResult = z.object({ roomName: z.string().nullable() });

export default function MapTab() {
  const theme = useTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ share?: string }>();
  const { data: me } = useMe();
  const { live } = useLive();
  const map = useMap();
  const [mode, setMode] = useState<Mode>(params.share ? 'share' : 'view');
  const [legend, setLegend] = useState(false);
  const [search, setSearch] = useState('');
  const [spot, setSpot] = useState<Point | null>(null);
  const [note, setNote] = useState('');

  const isStudent = me?.role === 'student';
  const canEdit = can(me ?? null, 'plan.edit');
  const canRequest = me?.role === 'teacher' && Boolean(me.classId);

  const share = useSend(
    (point: Point) =>
      api('/api/locations', LocationResult, {
        method: 'POST',
        body: {
          alertId: live?.alert?.state === 'active' ? live.alert.id : null,
          buildingId: map.buildingId,
          levelId: map.levelId,
          ...point,
        },
      }),
    {
      success: (result) => (result.roomName ? `You are in: ${result.roomName}` : 'Location shared'),
      onDone: () => setMode('view'),
    },
  );
  const request = useSend(
    () =>
      api('/api/meetups', OkResponse, {
        method: 'POST',
        body: {
          buildingId: map.buildingId,
          levelId: map.levelId,
          ...spot,
          note: note || undefined,
        },
      }),
    {
      success: 'Request sent to the health office',
      onDone: () => {
        setSpot(null);
        setNote('');
        setMode('view');
      },
    },
  );

  if (map.query.isPending) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (!map.query.data) {
    return (
      <Screen>
        <ErrorState error={map.query.error} onRetry={() => void map.query.refetch()} />
      </Screen>
    );
  }
  if (!map.plan || !map.level) {
    return (
      <Screen>
        {canEdit ? (
          <Empty title="No floor plan yet. Draw the first building.">
            <Button onPress={() => router.push('/editor')}>
              <Text>Start drawing</Text>
            </Button>
          </Empty>
        ) : (
          <Empty title="The floor plan isn’t ready yet." />
        )}
      </Screen>
    );
  }

  const data = map.query.data;
  const level = map.level;
  const here = (item: { levelId: string }) => item.levelId === level.id;

  const pins: CanvasPin[] = [
    ...data.pins.filter(here).map((pin) => ({ ...pin })),
    ...data.pendingRequests.filter(here).map((item) => ({
      id: item.id,
      kind: 'pending' as const,
      label: item.className,
      x: item.x,
      y: item.y,
    })),
    ...data.studentPins.filter(here).map((item) => ({
      id: item.id,
      kind: 'student' as const,
      label: item.name,
      x: item.x,
      y: item.y,
    })),
  ];

  const my = data.myLocation;
  const meetupPin = data.pins.find((pin) => pin.kind === 'meetup' && pin.classId === me?.classId);
  const assemblies = data.pins.filter((pin) => pin.kind === 'assembly');
  const target: PinItem | null = my
    ? (meetupPin ?? nearestPin(assemblies, { levelId: my.levelId, x: my.x, y: my.y }))
    : null;
  const sameLevel = Boolean(my && target && my.levelId === target.levelId);
  const route = my && target ? routeFor(map.plan, data.version, my, target) : null;
  const leg = route?.legs.find((item) => item.levelId === level.id);
  const staleRoom = Boolean(my?.roomName === null && my.levelId === level.id);

  if (my && here(my)) {
    pins.push({ id: 'me', kind: 'student', label: 'You', x: my.x, y: my.y });
  }

  function tap(point: Point) {
    if (mode === 'share') {
      share.mutate(point);
    } else if (mode === 'meetup') {
      setSpot(point);
    } else {
      const room = findRoomAt(level.rooms, point);
      if (room) toast(`${room.name} · ${ROOM_TYPE_LABELS[room.type]}`);
    }
  }

  const term = search.trim().toLowerCase();
  const results = term
    ? map.plan.buildings.flatMap((building) =>
        building.levels.flatMap((item) =>
          item.rooms
            .filter((room) => room.name.toLowerCase().includes(term))
            .map((room) => ({ room, level: item, building })),
        ),
      )
    : [];

  return (
    <Screen>
      <View className="gap-2 p-3">
        <LevelSwitcher
          plan={map.plan}
          buildingId={map.buildingId}
          levelId={map.levelId}
          onChange={map.select}
        />
        <View className="flex-row gap-2">
          <Input
            className="h-12 flex-1"
            placeholder="Search rooms"
            value={search}
            onChangeText={setSearch}
            accessibilityLabel="Search rooms"
          />
          <Button variant="outline" onPress={() => setLegend(true)}>
            <Text>Legend</Text>
          </Button>
        </View>
        {results.slice(0, 5).map(({ room, level: item, building }) => (
          <Button
            key={room.id}
            variant="ghost"
            onPress={() => {
              map.select(building.id, item.id);
              setSearch('');
            }}
          >
            <Text>
              {room.name} · {building.name} {item.name}
            </Text>
          </Button>
        ))}
      </View>

      <FloorCanvas
        level={level}
        backgroundUrl={level.background ? data.backgrounds[level.background.key] : undefined}
        pins={pins}
        onTap={tap}
        overlay={(X, Y) =>
          leg ? (
            <>
              {leg.points.length > 1 ? (
                <Polyline
                  points={leg.points.map((point) => `${X(point.x)},${Y(point.y)}`).join(' ')}
                  fill="none"
                  stroke={theme.purple}
                  strokeWidth={3}
                  strokeDasharray="8 6"
                />
              ) : null}
              {leg.stairs.map((point, index) => (
                <G key={index}>
                  <Circle
                    cx={X(point.x)}
                    cy={Y(point.y)}
                    r={13}
                    fill={theme.purple}
                    stroke="#FFFFFF"
                    strokeWidth={2}
                  />
                  <SvgText
                    x={X(point.x)}
                    y={Y(point.y) + 6}
                    fontSize={17}
                    fontWeight="800"
                    fill="#FFFFFF"
                    textAnchor="middle"
                  >
                    {route?.direction === 'up' ? '↑' : '↓'}
                  </SvgText>
                </G>
              ))}
            </>
          ) : null
        }
      />

      <View className="gap-2 p-3">
        {mode !== 'view' ? (
          <>
            <Text className="font-semibold">
              {mode === 'share'
                ? 'Tap your spot on the map.'
                : 'Tap the spot for your meet-up point.'}
            </Text>
            <Button variant="outline" onPress={() => setMode('view')}>
              <Text>Cancel</Text>
            </Button>
          </>
        ) : (
          <>
            {isStudent ? (
              <>
                <Text className="font-semibold">
                  {!my
                    ? 'Not shared'
                    : staleRoom
                      ? 'Your room changed on the map. Tap your spot again.'
                      : `You are in ${my.roomName ?? 'an open area'}${
                          !target
                            ? ''
                            : !route?.direct
                              ? ` · Suggested route to ${target.label}`
                              : sameLevel
                                ? ` · Direct line to ${target.label}`
                                : ` · ${target.label} is on another level`
                        }`}
                </Text>
                {leg?.note ? (
                  <Text>{leg.note}</Text>
                ) : route?.instruction && !leg ? (
                  <Text>{route.instruction}</Text>
                ) : null}
                <Button onPress={() => setMode('share')}>
                  <Text>Share my location</Text>
                </Button>
              </>
            ) : null}
            {canRequest ? (
              <Button onPress={() => setMode('meetup')}>
                <Text>Request meet-up point</Text>
              </Button>
            ) : null}
            {canEdit ? (
              <Button onPress={() => router.push('/editor')}>
                <Text>Edit plan</Text>
              </Button>
            ) : null}
          </>
        )}
      </View>

      <LegendSheet open={legend} onClose={() => setLegend(false)} level={level} />
      <Sheet open={Boolean(spot)} onClose={() => setSpot(null)} title="Request meet-up point">
        <Field
          label="Note (optional)"
          value={note}
          onChangeText={setNote}
          maxLength={200}
          multiline
          className="min-h-20 py-3"
          textAlignVertical="top"
        />
        <Button icon={Send} disabled={request.isPending} onPress={() => request.mutate(undefined)}>
          <Text>Send request</Text>
        </Button>
      </Sheet>
    </Screen>
  );
}
