import { EvacuationArea, OkResponse, SettingsResponse } from '@semblee/shared';
import { Stack } from 'expo-router';
import { Clock, MapPin, Save } from 'lucide-react-native';
import { useState } from 'react';
import { Field } from '@/components/field';
import { ListSection } from '@/components/list-section';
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
      <ListSection title="Check-ins" icon={Clock} inset>
        <Field
          label="Check-in interval (minutes)"
          keyboardType="number-pad"
          value={minutes}
          onChangeText={setTyped}
          hint="School-wide. Students are Overdue after this long with no check-in."
        />
      </ListSection>
      <ListSection title="Evacuation" icon={MapPin} inset>
        <Field
          label="Evacuation area"
          value={area}
          onChangeText={setTypedArea}
          maxLength={40}
          returnKeyType="done"
          hint="Used in alert messages, e.g. “Go to the school grounds.”"
        />
      </ListSection>
      <Button
        icon={Save}
        disabled={!valid || save.isPending}
        onPress={() => save.mutate(undefined)}
      >
        <Text>Save</Text>
      </Button>
    </Screen>
  );
}
