import {
  formatDateTime,
  MeetupListResponse,
  OkResponse,
  type FloorPlan,
  type MeetupRequestItem,
  type Point,
} from '@semblee/shared';
import { Stack } from 'expo-router';
import { Check, Inbox } from 'lucide-react-native';
import { useState } from 'react';
import { Modal, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { FloorCanvas } from '@/features/plan/floor-canvas';
import { useMap } from '@/features/plan/use-map';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';

/** A small look at where the adviser asked for the point. Pinch and pan wait for the larger map. */
function RequestSpot({ item, plan }: { item: MeetupRequestItem; plan: FloorPlan | null }) {
  const building = plan?.buildings.find((value) => value.id === item.buildingId);
  const level = building?.levels.find((value) => value.id === item.levelId);
  if (!building || !level) return null;
  return (
    <>
      <Text className="text-sm font-semibold">
        {building.name} · {level.name}
      </Text>
      <View className="h-52 overflow-hidden rounded-lg" pointerEvents="none">
        <FloorCanvas
          level={level}
          pins={[{ id: item.id, kind: 'pending', label: item.className, x: item.x, y: item.y }]}
        />
      </View>
    </>
  );
}

export default function Requests() {
  const list = useApi(['meetups'], '/api/meetups', MeetupListResponse);
  const map = useMap();
  const [rejecting, setRejecting] = useState<MeetupRequestItem | null>(null);
  const [reason, setReason] = useState('');
  const [moving, setMoving] = useState<MeetupRequestItem | null>(null);
  const [spot, setSpot] = useState<Point | null>(null);

  const review = useSend(
    (input: { id: string; decision: 'approve' | 'reject'; reviewNote?: string; point?: Point }) =>
      api(`/api/meetups/${input.id}/review`, OkResponse, {
        method: 'POST',
        body: { decision: input.decision, reviewNote: input.reviewNote, ...input.point },
      }),
    {
      success: 'Done',
      onDone: () => {
        setRejecting(null);
        setReason('');
        setMoving(null);
        setSpot(null);
      },
    },
  );

  const requests = list.data?.requests.filter((item) => item.status === 'pending') ?? [];
  const movingLevel = map.plan?.buildings
    .find((item) => item.id === moving?.buildingId)
    ?.levels.find((item) => item.id === moving?.levelId);

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Requests' }} />
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : requests.length === 0 ? (
        <Empty
          title="No requests"
          icon={Inbox}
          hint="Meet-up point requests from advisers appear here."
        />
      ) : (
        requests.map((item) => (
          <View key={item.id} className="gap-2 rounded-card border border-border bg-card p-4">
            <Text className="font-bold">
              {item.className} · {item.teacherName}
            </Text>
            <Text className="text-sm text-muted-foreground">{formatDateTime(item.createdAt)}</Text>
            {item.note ? <Text>{item.note}</Text> : null}
            <RequestSpot item={item} plan={map.plan} />
            <Button
              icon={Check}
              disabled={review.isPending}
              onPress={() => review.mutate({ id: item.id, decision: 'approve' })}
            >
              <Text>Approve</Text>
            </Button>
            <Button variant="outline" onPress={() => setMoving(item)}>
              <Text>Edit position then approve</Text>
            </Button>
            <Button variant="outline" onPress={() => setRejecting(item)}>
              <Text>Reject</Text>
            </Button>
          </View>
        ))
      )}
      <Sheet open={Boolean(rejecting)} onClose={() => setRejecting(null)} title="Reject request">
        <Field label="Reason" value={reason} onChangeText={setReason} maxLength={200} />
        <Button
          variant="destructive"
          disabled={!reason.trim() || review.isPending}
          onPress={() =>
            rejecting && review.mutate({ id: rejecting.id, decision: 'reject', reviewNote: reason })
          }
        >
          <Text>Reject</Text>
        </Button>
      </Sheet>
      <Modal visible={Boolean(moving)} onRequestClose={() => setMoving(null)} animationType="slide">
        {/* Android modals sit outside the app's gesture root, so taps need their own. */}
        <GestureHandlerRootView className="flex-1">
          <Screen edges={['top', 'left', 'right', 'bottom']}>
            <Text className="p-4 font-semibold">Tap the new spot for {moving?.className}.</Text>
            {movingLevel ? (
              <FloorCanvas
                level={movingLevel}
                pins={
                  moving
                    ? [
                        {
                          id: 'spot',
                          kind: 'pending',
                          label: moving.className,
                          x: spot?.x ?? moving.x,
                          y: spot?.y ?? moving.y,
                        },
                      ]
                    : []
                }
                onTap={setSpot}
              />
            ) : null}
            <View className="gap-2 p-4">
              <Button
                disabled={!spot || review.isPending}
                onPress={() =>
                  moving &&
                  spot &&
                  review.mutate({ id: moving.id, decision: 'approve', point: spot })
                }
              >
                <Text>Approve here</Text>
              </Button>
              <Button variant="outline" onPress={() => setMoving(null)}>
                <Text>Cancel</Text>
              </Button>
            </View>
          </Screen>
        </GestureHandlerRootView>
      </Modal>
    </Screen>
  );
}
