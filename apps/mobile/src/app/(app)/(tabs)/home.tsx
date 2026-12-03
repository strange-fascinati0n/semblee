import { DashboardResponse, homeCards, type HomeCard } from '@semblee/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Loading } from '@/components/states';
import { MotionView } from '@/components/ui/animated-pressable';
import { AdminCard } from '@/features/dashboard/admin-dashboard';
import { CardError } from '@/features/dashboard/card';
import { StudentCard } from '@/features/dashboard/student-dashboard';
import { TeacherCard } from '@/features/dashboard/teacher-dashboard';
import {
  DrillRunningCard,
  NoClassesCard,
  SchoolSummaryLink,
} from '@/features/dashboard/common-cards';
import { MessagesRow } from '@/features/chat/messages-row';
import { AllClearCard, SummaryList } from '@/features/summary/summary-list';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';
import { useEntrance } from '@/lib/motion';
import { useMe } from '@/lib/session';

/**
 * The role dashboard. During an active alert every role sees today's summary, unchanged, and
 * the dashboard isn't fetched at all.
 */
export default function Home() {
  const client = useQueryClient();
  const { data: me } = useMe();
  const { live } = useLive();
  const role = me?.role ?? 'student';
  const alertActive = live?.alert?.state === 'active';
  const staff = role !== 'student';
  const dashboard = useApi(['dashboard'], '/api/dashboard', DashboardResponse, {
    enabled: staff && !alertActive,
    refetchInterval: 60_000,
  });
  const [refreshing, setRefreshing] = useState(false);
  const enter = useEntrance(!staff || Boolean(dashboard.data));

  if (alertActive) {
    return <SummaryList title="Home" subtitle={me?.school.name} showAnnouncement />;
  }

  const subtitle = role === 'teacher' ? (me?.className ?? 'No class assigned') : me?.school.name;
  if (staff && dashboard.isPending) {
    return (
      <Screen title="Home" subtitle={subtitle}>
        <Loading />
      </Screen>
    );
  }

  const admin = dashboard.data?.role === 'admin' ? dashboard.data : null;
  const teacher = dashboard.data?.role === 'teacher' ? dashboard.data : null;
  const cards = homeCards(role, {
    alertActive,
    drillRunning: Boolean(live?.drill),
    hasClass: teacher ? Boolean(teacher.class) : Boolean(me?.classId),
    hasClasses: admin ? admin.counts.classes > 0 : true,
    pendingRequests: live?.pendingRequests ?? 0,
    pendingHazards: live?.pendingHazards ?? 0,
  });
  const failed = staff && !dashboard.data;
  let order = 0;

  function render(card: HomeCard) {
    switch (card) {
      case 'drill':
        return <DrillRunningCard />;
      case 'all_clear':
        return <AllClearCard />;
      case 'school_link':
        return <SchoolSummaryLink />;
      case 'messages':
        return <MessagesRow />;
      case 'no_classes':
        return <NoClassesCard />;
      default:
        if (role === 'student') return <StudentCard card={card} />;
        if (admin) return <AdminCard card={card} data={admin} />;
        if (teacher) return <TeacherCard card={card} data={teacher} />;
        return null;
    }
  }

  return (
    <Screen
      scroll
      title="Home"
      subtitle={subtitle}
      refreshing={refreshing}
      onRefresh={() => {
        setRefreshing(true);
        void client.refetchQueries({ type: 'active' }).finally(() => setRefreshing(false));
      }}
    >
      {failed ? (
        <View className="rounded-card border border-border bg-card p-4">
          <CardError onRetry={() => void dashboard.refetch()} />
        </View>
      ) : null}
      {cards.map((card) => (
        <MotionView key={card} entering={enter(order++)}>
          {render(card)}
        </MotionView>
      ))}
    </Screen>
  );
}
