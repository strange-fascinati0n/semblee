import {
  ClassListResponse,
  CreatedAccountResponse,
  OkResponse,
  TeacherListResponse,
  UsernameSuggestionResponse,
  type CreatedAccount,
  type TeacherItem,
} from '@semblee/shared';
import { Stack } from 'expo-router';
import { KeyRound, Plus, User, UserX } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, View } from 'react-native';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { Field } from '@/components/field';
import { FilterRow } from '@/components/filter-row';
import { GradePicker } from '@/components/grade-picker';
import { ListGroupItem, ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { Sheet } from '@/components/sheet';
import { Empty, ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { AccountResultSheet } from '@/features/accounts/account-result-sheet';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

export default function Teachers() {
  const theme = useTheme();
  const list = useApi(['teachers'], '/api/teachers', TeacherListResponse);
  const classes = useApi(['classes'], '/api/classes', ClassListResponse);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<TeacherItem | null>(null);
  const [deactivating, setDeactivating] = useState(false);
  const [created, setCreated] = useState<CreatedAccount | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [classChoice, setClassChoice] = useState('new');
  const { data: me } = useMe();
  const grades = me?.school.grades ?? [];
  const [picked, setGrade] = useState<string | null>(null);
  // Defaults to the school's first grade.
  const grade = picked ?? String(grades[0] ?? '');
  const [section, setSection] = useState('');

  useEffect(() => {
    if (!displayName.trim()) return;
    const timer = setTimeout(() => {
      void api(
        `/api/usernames/suggest?name=${encodeURIComponent(displayName)}`,
        UsernameSuggestionResponse,
      )
        .then((result) => setUsername(result.username))
        .catch(() => undefined);
    }, 400);
    return () => clearTimeout(timer);
  }, [displayName]);

  const free = (classes.data?.classes ?? []).filter((item) => !item.adviserId);
  const options = [
    ...free.map((item) => ({ value: item.id, label: item.name })),
    { value: 'new', label: 'New class' },
    { value: 'none', label: 'None yet' },
  ];

  const create = useSend(
    () =>
      api('/api/teachers', CreatedAccountResponse, {
        method: 'POST',
        body: {
          displayName,
          username,
          classId: classChoice === 'new' || classChoice === 'none' ? undefined : classChoice,
          newClass:
            classChoice === 'new' && section.trim() ? { grade: Number(grade), section } : undefined,
        },
      }),
    {
      onDone: (account) => {
        setAdding(false);
        setDisplayName('');
        setUsername('');
        setSection('');
        setCreated(account);
      },
    },
  );
  const reset = useSend(
    (id: string) =>
      api(`/api/users/${id}/reset-password`, CreatedAccountResponse, { method: 'POST' }),
    {
      onDone: (account) => {
        setSelected(null);
        setCreated(account);
      },
    },
  );
  const deactivate = useSend(
    (id: string) => api(`/api/users/${id}/deactivate`, OkResponse, { method: 'POST' }),
    {
      success: 'Account turned off',
      onDone: () => {
        setDeactivating(false);
        setSelected(null);
      },
    },
  );

  const canAdd = Boolean(displayName.trim() && username) && !create.isPending;

  const teachers = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (list.data?.teachers ?? []).filter((teacher) =>
      `${teacher.displayName} ${teacher.username}`.toLowerCase().includes(term),
    );
  }, [list.data, search]);

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Teachers' }} />
      <View className="gap-2 p-4 pb-2">
        <Input
          placeholder="Search"
          value={search}
          onChangeText={setSearch}
          className="h-12"
          accessibilityLabel="Search teachers"
        />
        <Button onPress={() => setAdding(true)}>
          <Text>+ Teacher</Text>
        </Button>
      </View>
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : (
        <FlatList
          data={teachers}
          keyExtractor={(item) => item.id}
          contentContainerClassName="p-4"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Empty title="No teachers yet" icon={User} />}
          renderItem={({ item, index }) => (
            <ListGroupItem index={index} count={teachers.length}>
              <ListRow
                icon={User}
                iconColor={item.active ? theme.tileTeal : theme.tileGray}
                title={item.displayName}
                subtitle={`${item.username} · ${item.className ?? 'No class'} · ${
                  item.active ? 'Active' : 'Turned off'
                }`}
                onPress={item.active ? () => setSelected(item) : undefined}
              />
            </ListGroupItem>
          )}
        />
      )}

      <Sheet open={adding} onClose={() => setAdding(false)} title="Add teacher">
        <Field label="Display name" value={displayName} onChangeText={setDisplayName} />
        <Field
          label="Username"
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Text className="font-semibold">Advisory class</Text>
        <FilterRow options={options} value={classChoice} onChange={setClassChoice} />
        {classChoice === 'new' ? (
          <>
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
          </>
        ) : null}
        <Button icon={Plus} disabled={!canAdd} onPress={() => create.mutate(undefined)}>
          <Text>Add teacher</Text>
        </Button>
      </Sheet>

      <Sheet
        open={Boolean(selected) && !deactivating}
        onClose={() => setSelected(null)}
        title={selected?.displayName}
      >
        <Button
          variant="outline"
          icon={KeyRound}
          disabled={reset.isPending}
          onPress={() => selected && reset.mutate(selected.id)}
        >
          <Text>Reset password</Text>
        </Button>
        <Button variant="outline" icon={UserX} onPress={() => setDeactivating(true)}>
          <Text>Deactivate</Text>
        </Button>
      </Sheet>
      <ConfirmSheet
        open={deactivating}
        title={`Turn off ${selected?.displayName ?? ''}'s account?`}
        message="They will be signed out and can't sign in again."
        confirmText="Deactivate"
        destructive
        busy={deactivate.isPending}
        onConfirm={() => selected && deactivate.mutate(selected.id)}
        onClose={() => setDeactivating(false)}
      />
      <AccountResultSheet account={created} onClose={() => setCreated(null)} />
    </Screen>
  );
}
