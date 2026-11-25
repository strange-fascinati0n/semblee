import { Stack } from 'expo-router';
import { ConversationList } from '@/features/chat/conversation-list';

/** Staff reach Messages from More; students have it as a tab. */
export default function Inbox() {
  return (
    <>
      <Stack.Screen options={{ title: 'Messages' }} />
      <ConversationList />
    </>
  );
}
