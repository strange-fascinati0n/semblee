import { Plus } from 'lucide-react-native';
import { CreatedAccountResponse, UsernameSuggestionResponse } from '@semblee/shared';
import { useEffect, useState } from 'react';
import { Sheet } from '@/components/sheet';
import { Field } from '@/components/field';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useSend } from '@/lib/hooks';
import type { CreatedAccount } from '@semblee/shared';

type Props = {
  open: boolean;
  classId: string;
  onClose: () => void;
  onCreated: (account: CreatedAccount) => void;
};

export function AddStudentSheet({ open, classId, onClose, onCreated }: Props) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [username, setUsername] = useState('');

  useEffect(() => {
    if (!firstName.trim() || !lastName.trim()) return;
    const query = `first=${encodeURIComponent(firstName)}&last=${encodeURIComponent(lastName)}`;
    const timer = setTimeout(() => {
      void api(`/api/usernames/suggest?${query}`, UsernameSuggestionResponse)
        .then((result) => setUsername(result.username))
        .catch(() => undefined);
    }, 400);
    return () => clearTimeout(timer);
  }, [firstName, lastName]);

  const create = useSend(
    () =>
      api('/api/students', CreatedAccountResponse, {
        method: 'POST',
        body: { firstName, lastName, username: username || undefined, classId },
      }),
    {
      onDone: (account) => {
        setFirstName('');
        setLastName('');
        setUsername('');
        onCreated(account);
      },
    },
  );

  return (
    <Sheet open={open} onClose={onClose} title="Add student">
      <Field
        label="First name"
        value={firstName}
        onChangeText={setFirstName}
        autoCapitalize="words"
      />
      <Field label="Last name" value={lastName} onChangeText={setLastName} autoCapitalize="words" />
      <Field
        label="Username"
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
      />
      <Button
        icon={Plus}
        disabled={!firstName.trim() || !lastName.trim() || create.isPending}
        onPress={() => create.mutate(undefined)}
      >
        <Text>Add student</Text>
      </Button>
    </Sheet>
  );
}
