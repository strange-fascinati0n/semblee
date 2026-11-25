import {
  can,
  CreatedAccountResponse,
  formatDateTime,
  formatPhone,
  formatTime,
  OkResponse,
  StudentDetailResponse,
  type CreatedAccount,
} from '@semblee/shared';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { History, MapPin, NotebookPen, Phone } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { toast } from 'sonner-native';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Field } from '@/components/field';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { ErrorState, Loading } from '@/components/states';
import { StatusChip } from '@/components/status-chip';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { AccountResultSheet } from '@/features/accounts/account-result-sheet';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { z } from 'zod';

const RingResult = z.object({ id: z.string(), alertsOff: z.boolean() });

export default function StudentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data: me } = useMe();
  const { live } = useLive();
  const active = live?.alert?.state === 'active';
  const detail = useApi(['student', id], `/api/students/${id}`, StudentDetailResponse);
  const [flagging, setFlagging] = useState(false);
  const [finding, setFinding] = useState(false);
  const [note, setNote] = useState('');
  const [deactivating, setDeactivating] = useState(false);
  const [reset, setReset] = useState<CreatedAccount | null>(null);

  const post = (path: string, body?: unknown) =>
    api(`/api/students/${id}/${path}`, OkResponse, { method: 'POST', body: body ?? {} });

  const markSafe = useSend(() => post('status', { status: 'safe' }), { success: 'Marked safe' });
  const flag = useSend(() => post('missing'), {
    success: 'Flagged missing',
    onDone: () => setFlagging(false),
  });
  const found = useSend(() => post('found', { note }), {
    success: 'Marked found',
    onDone: () => {
      setFinding(false);
      setNote('');
    },
  });
  const ring = useSend(
    () => api('/api/ring', RingResult, { method: 'POST', body: { studentId: id } }),
    {
      success: (result) => (result.alertsOff ? 'Alerts off on this phone' : 'Ringing…'),
    },
  );
  const resetPassword = useSend(
    () => api(`/api/users/${id}/reset-password`, CreatedAccountResponse, { method: 'POST' }),
    { onDone: (account) => setReset(account) },
  );
  const deactivate = useSend(
    () => api(`/api/users/${id}/deactivate`, OkResponse, { method: 'POST' }),
    {
      success: 'Account turned off',
      onDone: () => {
        setDeactivating(false);
        router.back();
      },
    },
  );

  if (detail.isPending) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (!detail.data) {
    return (
      <Screen>
        <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
      </Screen>
    );
  }
  const student = detail.data;
  const canManage = can(me ?? null, 'student.manage');

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: student.name }} />
      <View className="flex-row flex-wrap items-center gap-2">
        <Text className="flex-1 text-muted-foreground">{student.username}</Text>
        <StatusChip status={student.status} />
      </View>
      {student.note ? <Text className="font-semibold">{student.note}</Text> : null}
      {student.ringText ? <Text>Last ring: {student.ringText}</Text> : null}
      {student.alertsOff ? <Text className="font-semibold">Alerts off on this phone</Text> : null}

      {active ? (
        <View className="gap-2">
          <Button onPress={() => markSafe.mutate(undefined)} disabled={markSafe.isPending}>
            <Text>Mark safe</Text>
          </Button>
          {student.openMissing ? (
            <Button onPress={() => setFinding(true)}>
              <Text>Mark found</Text>
            </Button>
          ) : (
            <Button
              variant="destructive"
              disabled={!student.canFlagMissing}
              onPress={() => setFlagging(true)}
            >
              <Text>Flag missing</Text>
            </Button>
          )}
        </View>
      ) : null}
      <Button variant="outline" onPress={() => ring.mutate(undefined)} disabled={ring.isPending}>
        <Text>Ring phone</Text>
      </Button>

      {student.location ? (
        <ListSection title="Location" icon={MapPin} inset>
          <Text>
            {student.location.roomName ?? 'On the map'}
            {student.location.levelName ? ` · ${student.location.levelName}` : ''}
          </Text>
          <Text className="text-sm text-muted-foreground">
            Shared {formatTime(student.location.sharedAt)}
          </Text>
        </ListSection>
      ) : active ? (
        <Text className="text-muted-foreground">Location: Not shared</Text>
      ) : null}

      {student.contact ? (
        <ListSection title="Emergency contact" icon={Phone} inset>
          <Text>
            {student.contact.contactName} · {student.contact.relationship}
          </Text>
          <Button
            variant="outline"
            icon={Phone}
            onPress={() => void Linking.openURL(`tel:${student.contact!.contactPhone}`)}
          >
            <Text>Call {formatPhone(student.contact.contactPhone)}</Text>
          </Button>
        </ListSection>
      ) : null}
      {student.contact?.medicalNotes ? (
        <ListSection title="Medical notes" icon={NotebookPen} inset>
          <Text>{student.contact.medicalNotes}</Text>
        </ListSection>
      ) : null}

      {student.history.length > 0 ? (
        <ListSection title="History" icon={History} inset>
          {student.history.map((item) => (
            <View key={item.id}>
              <Text>{item.text}</Text>
              <Text className="text-sm text-muted-foreground">{formatDateTime(item.at)}</Text>
            </View>
          ))}
        </ListSection>
      ) : null}

      {canManage ? (
        <View className="gap-2">
          <Button
            variant="outline"
            onPress={() => resetPassword.mutate(undefined)}
            disabled={resetPassword.isPending}
          >
            <Text>Reset password</Text>
          </Button>
          <Button variant="outline" onPress={() => setDeactivating(true)}>
            <Text>Deactivate</Text>
          </Button>
        </View>
      ) : null}

      <ConfirmSheet
        open={flagging}
        title={`Flag ${student.name} as Missing?`}
        message="The health office is told right away."
        confirmText="Flag missing"
        destructive
        busy={flag.isPending}
        onConfirm={() => flag.mutate(undefined)}
        onClose={() => setFlagging(false)}
      />
      <Sheet open={finding} onClose={() => setFinding(false)} title="Mark found">
        <Field
          label="Note"
          value={note}
          onChangeText={setNote}
          maxLength={200}
          hint="Where they were found."
        />
        <Button disabled={!note.trim() || found.isPending} onPress={() => found.mutate(undefined)}>
          <Text>Mark found</Text>
        </Button>
      </Sheet>
      <ConfirmSheet
        open={deactivating}
        title={`Turn off ${student.name}'s account?`}
        message="They will be signed out and can't sign in again."
        confirmText="Deactivate"
        destructive
        busy={deactivate.isPending}
        onConfirm={() => deactivate.mutate(undefined)}
        onClose={() => setDeactivating(false)}
      />
      <AccountResultSheet
        account={reset}
        onClose={() => {
          setReset(null);
          toast.success('Password reset');
        }}
      />
    </Screen>
  );
}
