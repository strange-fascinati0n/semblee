import { OpenConversationResponse, MESSAGE_MAX, type AnnouncementItem } from '@semblee/shared';
import { useRouter, type Href } from 'expo-router';
import { Send } from 'lucide-react-native';
import { useState } from 'react';
import { Field } from '@/components/field';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useSend } from '@/lib/hooks';

/** A student's private reply to an announcement: it goes only to whoever sent it. */
export function ReplySheet({
  announcement,
  onClose,
}: {
  announcement: AnnouncementItem | null;
  onClose: () => void;
}) {
  const router = useRouter();
  const [text, setText] = useState('');
  const reply = useSend(
    () =>
      api(`/api/announcements/${announcement!.id}/reply`, OpenConversationResponse, {
        method: 'POST',
        body: { text },
      }),
    {
      onDone: ({ conversationId }) => {
        setText('');
        onClose();
        router.push(`/chat/${conversationId}` as Href);
      },
    },
  );
  return (
    <Sheet
      open={Boolean(announcement)}
      onClose={onClose}
      title={`Reply to ${announcement?.senderName ?? ''}`}
    >
      <Text className="text-muted-foreground">
        Only {announcement?.senderName} sees your reply.
      </Text>
      <Text className="text-sm text-muted-foreground">“{announcement?.text}”</Text>
      <Field
        label="Your reply"
        value={text}
        onChangeText={setText}
        multiline
        maxLength={MESSAGE_MAX}
        className="min-h-24 py-3"
        textAlignVertical="top"
      />
      <Button
        icon={Send}
        disabled={!text.trim() || reply.isPending}
        onPress={() => reply.mutate(undefined)}
      >
        <Text>Send reply</Text>
      </Button>
    </Sheet>
  );
}
