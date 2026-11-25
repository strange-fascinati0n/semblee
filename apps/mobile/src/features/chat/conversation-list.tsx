import { formatTime, manilaDateKey, formatDate, type ConversationItem } from '@semblee/shared';
import { useRouter, type Href } from 'expo-router';
import { Briefcase, MessageCircle, SquarePen, User, Users } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { ErrorState, Loading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { useConversations } from './hooks';
import { PeopleSheet } from './people-sheet';

const when = (at: Date) =>
  manilaDateKey(at) === manilaDateKey(new Date())
    ? formatTime(at)
    : formatDate(at).replace(/, \d{4}$/, '');

function NoDirect() {
  const theme = useTheme();
  return (
    <View className="items-center gap-2 p-6">
      <MessageCircle size={40} color={theme.muted} />
      <Text className="text-center text-muted-foreground">No direct messages yet.</Text>
    </View>
  );
}

function Unread({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <View className="min-w-7 items-center rounded-full bg-primary px-2 py-1">
      <Text className="text-sm font-bold text-primary-foreground">{count}</Text>
    </View>
  );
}

function Row({ item }: { item: ConversationItem }) {
  const router = useRouter();
  const theme = useTheme();
  const icon = item.kind === 'class' ? Users : item.kind === 'staff' ? Briefcase : User;
  const color =
    item.kind === 'class'
      ? theme.tileTeal
      : item.kind === 'staff'
        ? theme.tileGray
        : theme.tilePurple;
  const last = item.lastMessage;
  return (
    <ListRow
      icon={icon}
      iconColor={color}
      title={item.title}
      subtitle={
        last
          ? `${last.senderName}: ${last.text.replace(/\s+/g, ' ').slice(0, 80)}`
          : (item.subtitle ?? undefined)
      }
      accessibilityLabel={`${item.title}${item.unread ? `, ${item.unread} unread` : ''}`}
      value={
        <View className="items-end gap-1">
          {last ? (
            <Text className="text-xs text-muted-foreground">{when(last.createdAt)}</Text>
          ) : null}
          <Unread count={item.unread} />
        </View>
      }
      onPress={() => router.push(`/chat/${item.id}` as Href)}
    />
  );
}

/** Messages: class group, staff group and one-to-ones. Students see this as a tab. */
export function ConversationList({ title }: { title?: string }) {
  const list = useConversations();
  const [picking, setPicking] = useState(false);

  if (list.isPending) {
    return (
      <Screen title={title}>
        <Loading />
      </Screen>
    );
  }
  if (!list.data) {
    return (
      <Screen title={title}>
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </Screen>
    );
  }
  const items = list.data.conversations;
  const groups = items.filter((item) => item.kind !== 'direct');
  const direct = items.filter((item) => item.kind === 'direct');

  return (
    <Screen
      scroll
      title={title}
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
    >
      <Button icon={SquarePen} onPress={() => setPicking(true)}>
        <Text>New message</Text>
      </Button>
      {groups.length > 0 ? (
        <ListSection title="Groups">
          {groups.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </ListSection>
      ) : null}
      {direct.length > 0 ? (
        <ListSection title="Direct">
          {direct.map((item) => (
            <Row key={item.id} item={item} />
          ))}
        </ListSection>
      ) : (
        <NoDirect />
      )}
      <PeopleSheet open={picking} onClose={() => setPicking(false)} />
    </Screen>
  );
}
