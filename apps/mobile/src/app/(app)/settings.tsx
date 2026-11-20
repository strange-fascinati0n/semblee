import { EvacuationArea, OkResponse, SettingsResponse } from '@semblee/shared';
import { Stack } from 'expo-router';
import { useState } from 'react';
import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';

export default function Settings() {
  const settings = useApi(['settings'], '/api/settings', SettingsResponse);
  const [typed, setTyped] = useState<string | null>(null);
  const [typedArea, setTypedArea] = useState<string | null>(null);
  const minutes = typed ?? String(settings.data?.checkinIntervalMinutes ?? '');
  const area = typedArea ?? settings.data?.evacuationArea ?? '';

  const value = Number(minutes);
  const valid =
    Number.isInteger(value) && value >= 1 && value <= 60 && EvacuationArea.safeParse(area).success;
  const save = useSend(
    () =>
      api('/api/settings', OkResponse, {
        method: 'PATCH',
        body: { checkinIntervalMinutes: value, evacuationArea: area.trim() },
      }),
    { success: 'Saved' },
  );

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Settings' }} />
      <Field
        label="Check-in interval (minutes)"
        keyboardType="number-pad"
        value={minutes}
        onChangeText={setTyped}
        hint="School-wide. Students are Overdue after this long with no check-in."
      />
      <Field
        label="Evacuation area"
        value={area}
        onChangeText={setTypedArea}
        maxLength={40}
        returnKeyType="done"
        hint="Used in alert messages, e.g. “Go to the school grounds.”"
      />
      <Button disabled={!valid || save.isPending} onPress={() => save.mutate(undefined)}>
        <Text>Save</Text>
      </Button>
    </Screen>
  );
}
