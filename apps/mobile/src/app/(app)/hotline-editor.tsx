import { formatPhone, HotlineListResponse, OkResponse, type HotlineItem } from '@semblee/shared';
import { Stack } from 'expo-router';
import { Archive, ArrowDown, ArrowUp, Phone, Plus, Save } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Field } from '@/components/field';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';

type Form = { id: string | null; name: string; number: string; description: string };
const BLANK: Form = { id: null, name: '', number: '', description: '' };

export default function HotlineEditor() {
  const theme = useTheme();
  const list = useApi(['hotlines'], '/api/hotlines', HotlineListResponse);
  const [form, setForm] = useState<Form | null>(null);
  const [archiving, setArchiving] = useState(false);

  const save = useSend(
    (value: Form) =>
      api(value.id ? `/api/hotlines/${value.id}` : '/api/hotlines', OkResponse, {
        method: value.id ? 'PATCH' : 'POST',
        body: { name: value.name, number: value.number, description: value.description },
      }),
    { success: 'Saved', onDone: () => setForm(null) },
  );
  const archive = useSend(
    (id: string) => api(`/api/hotlines/${id}`, OkResponse, { method: 'DELETE' }),
    {
      success: 'Removed',
      onDone: () => {
        setArchiving(false);
        setForm(null);
      },
    },
  );
  const reorder = useSend((ids: string[]) =>
    api('/api/hotlines/order', OkResponse, { method: 'PUT', body: { ids } }),
  );

  const hotlines = list.data?.hotlines ?? [];
  const move = (index: number, by: number) => {
    const ids = hotlines.map((item: HotlineItem) => item.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + by, 0, id!);
    reorder.mutate(ids);
  };

  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Hotline editor' }} />
      <Button icon={Plus} onPress={() => setForm(BLANK)}>
        <Text>Add hotline</Text>
      </Button>
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : hotlines.length === 0 ? (
        <Empty title="No hotlines yet." icon={Phone} hint="Add the school's emergency numbers." />
      ) : (
        <ListSection footer="Everyone sees them in this order.">
          {hotlines.map((item, index) => (
            <ListRow
              key={item.id}
              icon={Phone}
              iconColor={theme.tileGreen}
              title={item.name}
              subtitle={formatPhone(item.number)}
              onPress={() =>
                setForm({
                  id: item.id,
                  name: item.name,
                  number: item.number,
                  description: item.description ?? '',
                })
              }
              right={
                <View className="flex-row">
                  <AnimatedPressable
                    accessibilityRole="button"
                    accessibilityLabel={`Move ${item.name} up`}
                    className="h-12 w-12 items-center justify-center"
                    disabled={index === 0}
                    onPress={() => move(index, -1)}
                  >
                    <ArrowUp color={index === 0 ? theme.border : theme.text} size={20} />
                  </AnimatedPressable>
                  <AnimatedPressable
                    accessibilityRole="button"
                    accessibilityLabel={`Move ${item.name} down`}
                    className="h-12 w-12 items-center justify-center"
                    disabled={index === hotlines.length - 1}
                    onPress={() => move(index, 1)}
                  >
                    <ArrowDown
                      color={index === hotlines.length - 1 ? theme.border : theme.text}
                      size={20}
                    />
                  </AnimatedPressable>
                </View>
              }
            />
          ))}
        </ListSection>
      )}
      <Sheet
        open={Boolean(form) && !archiving}
        onClose={() => setForm(null)}
        title={form?.id ? 'Edit hotline' : 'Add hotline'}
      >
        <Field
          label="Name"
          value={form?.name ?? ''}
          onChangeText={(name) => setForm((old) => old && { ...old, name })}
        />
        <Field
          label="Number"
          keyboardType="phone-pad"
          value={form?.number ?? ''}
          onChangeText={(number) => setForm((old) => old && { ...old, number })}
        />
        <Field
          label="Description (optional)"
          value={form?.description ?? ''}
          onChangeText={(description) => setForm((old) => old && { ...old, description })}
        />
        <Button
          icon={Save}
          disabled={!form?.name.trim() || !form?.number.trim() || save.isPending}
          onPress={() => form && save.mutate(form)}
        >
          <Text>Save</Text>
        </Button>
        {form?.id ? (
          <Button variant="outline" icon={Archive} onPress={() => setArchiving(true)}>
            <Text>Archive</Text>
          </Button>
        ) : null}
      </Sheet>
      <ConfirmSheet
        open={archiving}
        title={`Archive ${form?.name ?? ''}?`}
        confirmText="Archive"
        destructive
        onConfirm={() => form?.id && archive.mutate(form.id)}
        onClose={() => setArchiving(false)}
      />
    </Screen>
  );
}
