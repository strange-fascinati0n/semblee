import { ChatPeopleResponse, OpenConversationResponse } from '@semblee/shared';
import { useRouter, type Href } from 'expo-router';
import { Search, User } from 'lucide-react-native';
import { useState } from 'react';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Sheet } from '@/components/sheet';
import { Field } from '@/components/field';
import { Loading } from '@/components/states';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { useTheme } from '@/lib/theme';

/** Who this person may start a one-to-one with; the server decides the list. */
export function PeopleSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const theme = useTheme();
  const [search, setSearch] = useState('');
  const people = useApi(['chat-people'], '/api/conversations/people', ChatPeopleResponse, {
    enabled: open,
  });
  const start = useSend(
    (userId: string) =>
      api('/api/conversations', OpenConversationResponse, { method: 'POST', body: { userId } }),
    {
      onDone: ({ conversationId }) => {
        onClose();
        setSearch('');
        router.push(`/chat/${conversationId}` as Href);
      },
    },
  );
  const term = search.trim().toLowerCase();
  const list = (people.data?.people ?? []).filter((person) =>
    `${person.name} ${person.detail ?? ''}`.toLowerCase().includes(term),
  );
  return (
    <Sheet open={open} onClose={onClose} title="New message">
      <Field
        label="Search"
        icon={Search}
        value={search}
        onChangeText={setSearch}
        autoCorrect={false}
      />
      {people.isPending ? (
        <Loading inline />
      ) : list.length === 0 ? (
        <Text className="text-muted-foreground">No one to show.</Text>
      ) : (
        <ListSection>
          {list.map((person) => (
            <ListRow
              key={person.id}
              icon={User}
              iconColor={person.role === 'student' ? theme.tilePurple : theme.tileTeal}
              title={person.name}
              subtitle={person.detail ?? undefined}
              onPress={() => start.mutate(person.id)}
            />
          ))}
        </ListSection>
      )}
    </Sheet>
  );
}
