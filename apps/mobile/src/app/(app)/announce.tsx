import { ClassListResponse, OkResponse } from '@semblee/shared';
import { Stack, useRouter } from 'expo-router';
import { Megaphone, Send } from 'lucide-react-native';
import { useState } from 'react';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Field } from '@/components/field';
import { FilterRow } from '@/components/filter-row';
import { Screen } from '@/components/screen';
import { Empty } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useMe } from '@/lib/session';

export default function Announce() {
  const router = useRouter();
  const { data: me } = useMe();
  const isAdmin = me?.role === 'admin';
  const classes = useApi(['classes'], '/api/classes', ClassListResponse, { enabled: isAdmin });
  const [text, setText] = useState('');
  const [target, setTarget] = useState('all');
  const [confirming, setConfirming] = useState(false);

  const classId = isAdmin ? (target === 'all' ? null : target) : (me?.classId ?? null);
  const options = [
    { value: 'all', label: 'All classes' },
    ...(classes.data?.classes ?? []).map((item) => ({ value: item.id, label: item.name })),
  ];
  const targetName = isAdmin
    ? (options.find((option) => option.value === target)?.label ?? '')
    : (me?.className ?? '');

  const send = useSend(
    () => api('/api/announcements', OkResponse, { method: 'POST', body: { classId, text } }),
    {
      success: 'Announcement sent',
      onDone: () => {
        setConfirming(false);
        router.back();
      },
    },
  );

  if (!isAdmin && !me?.classId) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Announce' }} />
        <Empty
          title="No advisory class yet. Ask the health office to assign one."
          icon={Megaphone}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Announce' }} />
      {isAdmin ? <FilterRow options={options} value={target} onChange={setTarget} /> : null}
      <Field
        label="Message"
        value={text}
        onChangeText={setText}
        multiline
        maxLength={500}
        className="min-h-32 py-3"
        textAlignVertical="top"
        hint={`${text.length}/500`}
      />
      <Button icon={Send} disabled={!text.trim()} onPress={() => setConfirming(true)}>
        <Text>Send to {targetName}</Text>
      </Button>
      <ConfirmSheet
        open={confirming}
        title={`Send to ${targetName}?`}
        message={text}
        confirmText="Send"
        busy={send.isPending}
        onConfirm={() => send.mutate(undefined)}
        onClose={() => setConfirming(false)}
      />
    </Screen>
  );
}
