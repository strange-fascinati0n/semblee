import { AnnouncementListResponse } from '@semblee/shared';
import { Stack } from 'expo-router';
import { Megaphone } from 'lucide-react-native';
import { useState } from 'react';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { ReplySheet } from '@/features/chat/reply-sheet';
import { AnnouncementCard } from '@/features/summary/summary-list';
import { useApi } from '@/lib/hooks';
import { useMe } from '@/lib/session';
import type { AnnouncementItem } from '@semblee/shared';

export default function Announcements() {
  const list = useApi(['announcement-list'], '/api/announcements', AnnouncementListResponse);
  const { data: me } = useMe();
  const [replyTo, setReplyTo] = useState<AnnouncementItem | null>(null);
  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Announcements' }} />
      {list.isPending ? (
        <Loading />
      ) : !list.data ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.announcements.length === 0 ? (
        <Empty title="No announcements" icon={Megaphone} />
      ) : (
        list.data.announcements.map((item) => (
          <AnnouncementCard
            key={item.id}
            announcement={item}
            heading={false}
            onReply={me?.role === 'student' ? () => setReplyTo(item) : undefined}
          />
        ))
      )}
      <ReplySheet announcement={replyTo} onClose={() => setReplyTo(null)} />
    </Screen>
  );
}
