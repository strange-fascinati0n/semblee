import {
  ClassListResponse,
  OkResponse,
  TeacherListResponse,
  type ClassItem,
} from '@semblee/shared';
import { Stack, useRouter } from 'expo-router';
import { Plus, School, Users } from 'lucide-react-native';
import { useState } from 'react';
import { FlatList, View } from 'react-native';
import { z } from 'zod';
import { Field } from '@/components/field';
import { GradePicker } from '@/components/grade-picker';
import { ListGroupItem, ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

export default function Classes() {
  const theme = useTheme();
  const router = useRouter();
  const list = useApi(['classes'], '/api/classes', ClassListResponse);
  const teachers = useApi(['teachers'], '/api/teachers', TeacherListResponse);
  const [adding, setAdding] = useState(false);
  const { data: me } = useMe();
  const grades = me?.school.grades ?? [];
  const [picked, setGrade] = useState<string | null>(null);
  // Defaults to the school's first grade.
  const grade = picked ?? String(grades[0] ?? '');
  const [section, setSection] = useState('');
  const [selected, setSelected] = useState<ClassItem | null>(null);

  const create = useSend(
    () =>
      api('/api/classes', z.object({ id: z.string() }), {
        method: 'POST',
        body: { grade: Number(grade), section },
      }),
    {
      success: 'Class added',
      onDone: () => {
        setAdding(false);
        setSection('');
      },
    },
  );
  const assign = useSend(
    (adviserId: string | null) =>
      api(`/api/classes/${selected?.id}`, OkResponse, { method: 'PATCH', body: { adviserId } }),
    { success: 'Adviser updated', onDone: () => setSelected(null) },
  );

  const canAdd = Boolean(section.trim() && grade) && !create.isPending;
  const free = (teachers.data?.teachers ?? []).filter((item) => item.active && !item.className);

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Classes' }} />
      <View className="p-4 pb-2">
        <Button onPress={() => setAdding(true)}>
          <Text>+ Class</Text>
        </Button>
      </View>
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <FlatList
          data={list.data.classes}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4"
          ListEmptyComponent={<Empty title="No classes yet" icon={School} />}
          renderItem={({ item, index }) => (
            <ListGroupItem index={index} count={list.data.classes.length}>
              <ListRow
                icon={School}
                iconColor={theme.tileTeal}
                title={item.name}
                subtitle={`${item.adviserName ?? 'No adviser'} · ${item.studentCount} students`}
                onPress={() => setSelected(item)}
              />
            </ListGroupItem>
          )}
        />
      )}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add class">
        <GradePicker grades={grades} value={grade} onChange={setGrade} />
        <Field
          label="Section"
          value={section}
          onChangeText={setSection}
          returnKeyType="done"
          onSubmitEditing={() => {
            if (canAdd) create.mutate(undefined);
          }}
        />
        <Button icon={Plus} disabled={!canAdd} onPress={() => create.mutate(undefined)}>
          <Text>Add class</Text>
        </Button>
      </Sheet>
      <Sheet open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.name}>
        <Button
          variant="outline"
          icon={Users}
          onPress={() => {
            const id = selected?.id;
            setSelected(null);
            if (id) router.push(`/roster/${id}`);
          }}
        >
          <Text>Open roster</Text>
        </Button>
        <Text className="font-semibold">Adviser</Text>
        {free.map((teacher) => (
          <Button key={teacher.id} variant="outline" onPress={() => assign.mutate(teacher.id)}>
            <Text>{teacher.displayName}</Text>
          </Button>
        ))}
        {free.length === 0 ? (
          <Text className="text-muted-foreground">Every teacher already has a class.</Text>
        ) : null}
        {selected?.adviserId ? (
          <Button variant="outline" onPress={() => assign.mutate(null)}>
            <Text>Remove adviser</Text>
          </Button>
        ) : null}
      </Sheet>
    </Screen>
  );
}
