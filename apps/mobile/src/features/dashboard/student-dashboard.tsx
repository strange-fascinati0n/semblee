import {
  AnnouncementListResponse,
  HotlineListResponse,
  MaybeContactResponse,
  SummaryClassDetail,
  type HomeCard,
} from '@semblee/shared';
import { useRouter, type Href } from 'expo-router';
import { MapPin, Phone, TriangleAlert, UserRound } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { HotlineRow } from '@/components/hotline-row';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Loading } from '@/components/states';
import { StatusChip } from '@/components/status-chip';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ReplySheet } from '@/features/chat/reply-sheet';
import { AnnouncementCard } from '@/features/summary/summary-list';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';
import { CardError, CardNote, DashCard } from './card';

/** Today's own attendance chip, from the class list every role may read. */
function MyStatus() {
  const { data: me } = useMe();
  const classId = me?.classId ?? '';
  const detail = useApi(['class', classId], `/api/summary/classes/${classId}`, SummaryClassDetail, {
    enabled: Boolean(classId),
  });
  const mine = detail.data?.students.find((student) => student.id === me?.id);
  return (
    <DashCard title="My status" icon={UserRound}>
      {classId && detail.isPending ? (
        <Loading inline />
      ) : classId && !detail.data ? (
        <CardError onRetry={() => void detail.refetch()} />
      ) : (
        <View className="flex-row flex-wrap items-center gap-3">
          <StatusChip status={mine?.status ?? 'unmarked'} />
          {/* Check-ins only run during an alert, and then Home shows the summary instead. */}
          <Text className="text-muted-foreground">No check-in due</Text>
        </View>
      )}
    </DashCard>
  );
}

function LatestAnnouncement() {
  const { live } = useLive();
  const list = useApi(
    ['announcements', live?.latestAnnouncementId],
    '/api/announcements',
    AnnouncementListResponse,
  );
  const latest = list.data?.announcements[0];
  const [replying, setReplying] = useState(false);
  if (latest) {
    return (
      <>
        <AnnouncementCard announcement={latest} onReply={() => setReplying(true)} />
        <ReplySheet announcement={replying ? latest : null} onClose={() => setReplying(false)} />
      </>
    );
  }
  return (
    <DashCard title="Latest announcement">
      {list.isPending ? (
        <Loading inline />
      ) : !list.data ? (
        <CardError onRetry={() => void list.refetch()} />
      ) : (
        <CardNote>No announcements yet</CardNote>
      )}
    </DashCard>
  );
}

function Hotlines() {
  const router = useRouter();
  const list = useApi(['hotlines'], '/api/hotlines', HotlineListResponse);
  return (
    <View className="gap-2">
      {list.isPending ? (
        <Loading inline />
      ) : !list.data ? (
        <CardError onRetry={() => void list.refetch()} />
      ) : (
        <ListSection title="Hotlines">
          {[
            ...list.data.hotlines
              .slice(0, 2)
              .map((hotline) => <HotlineRow key={hotline.id} hotline={hotline} />),
            <ListRow
              key="all"
              title="All hotlines"
              onPress={() => router.navigate('/hotlines' as Href)}
            />,
          ]}
        </ListSection>
      )}
    </View>
  );
}

function EmergencyContact() {
  const router = useRouter();
  const theme = useTheme();
  // The same query Profile uses: the student's own card, no audit write.
  const contact = useApi(['contact'], '/api/me/contact', MaybeContactResponse);
  if (contact.isPending) return <Loading inline />;
  if (!contact.data) return <CardError onRetry={() => void contact.refetch()} />;
  const set = Boolean(contact.data.contact);
  return (
    <ListSection title="Emergency contact">
      <ListRow
        icon={Phone}
        iconColor={set ? theme.tileGreen : theme.tileGray}
        title={set ? 'Set' : 'Not set: add one in Profile'}
        onPress={() => router.navigate('/profile' as Href)}
      />
    </ListSection>
  );
}

/** One student card: their own status and the few things they act on. */
export function StudentCard({ card }: { card: HomeCard }) {
  const router = useRouter();
  const theme = useTheme();
  const { data: me } = useMe();
  switch (card) {
    case 'my_status':
      return <MyStatus />;
    case 'announcement':
      return <LatestAnnouncement />;
    case 'hotlines':
      return <Hotlines />;
    case 'go_to':
      return (
        <ListSection title="Go to">
          <ListRow
            icon={MapPin}
            iconColor={theme.tileTeal}
            title={`Evacuation area: ${me?.school.evacuationArea ?? 'school grounds'}`}
            value="Map"
            onPress={() => router.navigate('/map' as Href)}
          />
        </ListSection>
      );
    case 'contact':
      return <EmergencyContact />;
    case 'report_hazard':
      return (
        <DashCard title="See something unsafe?" icon={TriangleAlert}>
          <Button variant="outline" onPress={() => router.push('/hazard-new' as Href)}>
            <Text>Report a hazard</Text>
          </Button>
        </DashCard>
      );
    default:
      return null;
  }
}
