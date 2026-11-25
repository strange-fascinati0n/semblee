import { MESSAGE_MAX, type MessageItem } from '@semblee/shared';
import { Stack } from 'expo-router';
import { Flag, Lock, Send, ShieldAlert } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { FlatList, View } from 'react-native';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { Bubble } from './bubble';
import { markRead, useConversation, useSendMessage } from './hooks';
import { ReportSheet } from './report-sheet';

/** The bubbles, newest at the bottom, in a list that starts from the bottom. */
export function MessageList({ messages, groups }: { messages: MessageItem[]; groups: boolean }) {
  return (
    <FlatList
      inverted
      className="flex-1"
      data={[...messages].reverse()}
      keyExtractor={(item) => item.id}
      contentContainerClassName="gap-3 p-4"
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => <Bubble message={item} showName={groups} />}
    />
  );
}

/** One chat: header with Report, notice, bubbles, composer (or a read-only line). */
export function ChatView({ id }: { id: string }) {
  const theme = useTheme();
  const chat = useConversation(id);
  const [text, setText] = useState('');
  const [reporting, setReporting] = useState(false);
  const send = useSendMessage(id, () => setText(''));
  const count = chat.data?.messages.length ?? 0;

  // Opening the chat, and every new message while it's open, counts as read.
  useEffect(() => {
    void markRead(id);
  }, [id, count]);

  const header = (
    <Stack.Screen
      options={{
        title: chat.data?.conversation.title ?? 'Messages',
        headerRight: () => (
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel="Report this chat"
            onPress={() => setReporting(true)}
            className="h-12 w-12 items-center justify-center"
          >
            <Flag size={22} color={theme.text} />
          </AnimatedPressable>
        ),
      }}
    />
  );

  if (chat.isPending) {
    return (
      <Screen>
        {header}
        <Loading />
      </Screen>
    );
  }
  if (!chat.data) {
    return (
      <Screen>
        {header}
        <ErrorState error={chat.error} onRetry={() => void chat.refetch()} />
      </Screen>
    );
  }
  const { conversation, messages } = chat.data;
  const canSend = text.trim().length > 0 && !send.isPending;

  return (
    <Screen>
      {header}
      {conversation.includesStudent ? (
        <View className="flex-row items-center gap-2 border-b border-border px-4 py-2">
          <ShieldAlert size={16} color={theme.muted} />
          <Text className="flex-1 text-sm text-muted-foreground">
            Chats can be reviewed by the school if someone reports them.
          </Text>
        </View>
      ) : null}
      {messages.length === 0 ? (
        <Empty title="No messages yet" hint="Say hello." />
      ) : (
        <MessageList messages={messages} groups={conversation.kind !== 'direct'} />
      )}
      {conversation.readOnly ? (
        <View className="flex-row items-center gap-2 border-t border-border p-4">
          <Lock size={18} color={theme.muted} />
          <Text className="flex-1 text-muted-foreground">
            Read-only: you can no longer write in this chat.
          </Text>
        </View>
      ) : (
        <View className="flex-row items-end gap-2 border-t border-border p-3">
          <Input
            className="max-h-32 min-h-12 flex-1 py-3"
            multiline
            maxLength={MESSAGE_MAX}
            placeholder="Message"
            value={text}
            onChangeText={setText}
            accessibilityLabel="Message"
            textAlignVertical="top"
          />
          <AnimatedPressable
            accessibilityRole="button"
            accessibilityLabel="Send"
            accessibilityState={{ disabled: !canSend }}
            disabled={!canSend}
            onPress={() => send.mutate(text.trim())}
            className="h-12 w-12 items-center justify-center rounded-full bg-primary"
            style={{ opacity: canSend ? 1 : 0.5 }}
          >
            <Send size={20} color={theme.onPrimary} />
          </AnimatedPressable>
        </View>
      )}
      <ReportSheet conversationId={id} open={reporting} onClose={() => setReporting(false)} />
    </Screen>
  );
}
