import {
  can,
  formatPhone,
  HAZARD_SHORT_LABELS,
  HAZARD_TYPES,
  HazardCreatedResponse,
  HotlineListResponse,
  MAX_OPEN_REPORTS,
  TOO_MANY_OPEN_TEXT,
  type HazardType,
} from '@semblee/shared';
import { Stack, useRouter, type Href } from 'expo-router';
import { CloudOff, PhoneCall, ShieldAlert } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, View, type TextInput } from 'react-native';
import { Callout } from '@/components/callout';
import { Field } from '@/components/field';
import { FilterRow } from '@/components/filter-row';
import { HAZARD_ICONS } from '@/components/hazard-chip';
import { callHotline } from '@/components/hotline-row';
import { useNetwork } from '@/components/network';
import { Screen } from '@/components/screen';
import { Empty } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { emergencyHotline, useHazards, usePlan } from '@/features/hazards/hooks';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

const NOT_SURE = 'none';

/** Students and advisers tell the health office about a hazard. No photos, no location: text only. */
export default function HazardNew() {
  const router = useRouter();
  const theme = useTheme();
  const { data: me } = useMe();
  const { live } = useLive();
  const { online } = useNetwork();
  const { plan } = usePlan();
  const hotlines = useApi(['hotlines'], '/api/hotlines', HotlineListResponse);
  const open = useHazards('open');
  const noteRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [type, setType] = useState<HazardType | null>(null);
  const [buildingId, setBuildingId] = useState(NOT_SURE);
  const [levelId, setLevelId] = useState(NOT_SURE);
  const [where, setWhere] = useState('');
  const [note, setNote] = useState('');

  const send = useSend(
    (input: { type: HazardType; buildingId: string | null; levelId: string | null }) =>
      api('/api/hazard-reports', HazardCreatedResponse, {
        method: 'POST',
        body: { ...input, where, note: note.trim() || undefined },
      }),
    {
      success: 'Report sent',
      onDone: ({ report }) => router.replace(`/hazard/${report.id}` as Href),
    },
  );

  const allowed = can(me ? { id: me.id, role: me.role } : null, 'hazard.report');
  const alertActive = live?.alert?.state === 'active';
  const atLimit = (open.data?.reports.length ?? 0) >= MAX_OPEN_REPORTS;
  const hotline = emergencyHotline(hotlines.data?.hotlines);
  const building = plan?.buildings.find((item) => item.id === buildingId);
  const picked = building && levelId !== NOT_SURE;
  const ready = Boolean(type) && where.trim().length >= 3;

  if (me && !allowed) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Report a hazard' }} />
        <Empty title="Admins trigger alerts directly" icon={ShieldAlert} />
      </Screen>
    );
  }

  const callButton = hotline ? (
    <Button
      variant="outline"
      icon={PhoneCall}
      className="self-start"
      accessibilityLabel={`Call ${hotline.name}`}
      onPress={() => void callHotline(hotline)}
    >
      <Text>Call {formatPhone(hotline.number)}</Text>
    </Button>
  ) : null;

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Report a hazard' }} />
      <Callout icon={ShieldAlert} title="Danger right now?">
        <Text>Leave the area and tell the nearest teacher.</Text>
        {alertActive ? (
          <Text className="font-semibold">An alert is active. Follow your adviser first.</Text>
        ) : null}
        {callButton}
      </Callout>

      {atLimit ? (
        <Callout icon={ShieldAlert} title="Report limit reached">
          <Text>{TOO_MANY_OPEN_TEXT}</Text>
          <Button
            variant="outline"
            className="self-start"
            onPress={() => router.push('/hazards' as Href)}
          >
            <Text>My reports</Text>
          </Button>
        </Callout>
      ) : null}

      <View
        className={cn('gap-3', atLimit && 'opacity-50')}
        pointerEvents={atLimit ? 'none' : 'auto'}
      >
        <Text accessibilityRole="header" className="font-bold">
          What is it?
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {HAZARD_TYPES.map((item) => {
            const Icon = HAZARD_ICONS[item];
            const selected = type === item;
            return (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                onPress={() => setType(item)}
                className={cn(
                  'min-h-16 w-[48.5%] flex-row items-center gap-2 rounded-xl border border-border bg-card px-3 py-2',
                  selected && 'bg-primary',
                )}
              >
                <Icon size={20} color={selected ? theme.onPrimary : theme.text} />
                <Text className={cn('flex-1 font-bold', selected && 'text-primary-foreground')}>
                  {HAZARD_SHORT_LABELS[item]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {plan && plan.buildings.length > 0 ? (
          <>
            <Text accessibilityRole="header" className="font-bold">
              Building (optional)
            </Text>
            <FilterRow
              wrap
              options={[
                { value: NOT_SURE, label: 'Not sure' },
                ...plan.buildings.map((item) => ({ value: item.id, label: item.name })),
              ]}
              value={buildingId}
              onChange={(value) => {
                setBuildingId(value);
                setLevelId(NOT_SURE);
              }}
            />
            {building ? (
              <>
                <Text accessibilityRole="header" className="font-bold">
                  Floor
                </Text>
                <FilterRow
                  wrap
                  options={[
                    { value: NOT_SURE, label: 'Not sure' },
                    ...building.levels.map((item) => ({ value: item.id, label: item.name })),
                  ]}
                  value={levelId}
                  onChange={setLevelId}
                />
              </>
            ) : null}
          </>
        ) : null}

        <Field
          label="Where exactly?"
          value={where}
          onChangeText={setWhere}
          maxLength={120}
          placeholder="Chem lab, 2nd floor, near the fume hood"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => noteRef.current?.focus()}
        />
        <Field
          ref={noteRef}
          label="Anything else? (optional)"
          value={note}
          onChangeText={setNote}
          multiline
          maxLength={280}
          className="min-h-24 py-3"
          textAlignVertical="top"
          hint={`${note.length}/280`}
        />
        <Text className="text-muted-foreground">Your name is sent with the report.</Text>
      </View>

      {online ? null : (
        <Callout icon={CloudOff} title="You're offline">
          <Text>
            {"You're offline, so this can't be sent. Call a hotline or tell the nearest teacher."}
          </Text>
          {callButton}
        </Callout>
      )}

      <Button
        size="lg"
        disabled={!ready || !online || atLimit || send.isPending}
        onPress={() =>
          type &&
          send.mutate({
            type,
            buildingId: picked ? buildingId : null,
            levelId: picked ? levelId : null,
          })
        }
      >
        <Text>{send.isPending ? 'Sending…' : 'Send report'}</Text>
      </Button>
    </Screen>
  );
}
