import { useLocalSearchParams } from 'expo-router';
import { ChatView } from '@/features/chat/chat-view';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ChatView id={id} />;
}
