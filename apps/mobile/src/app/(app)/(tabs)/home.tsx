import { DashboardResponse, homeCards, type HomeCard } from '@semblee/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Screen } from '@/components/screen';
import { Loading } from '@/components/states';
import { MotionView } from '@/components/ui/animated-pressable';
import { AdminCard } from '@/features/dashboard/admin-dashboard';
import { CardError } from '@/features/dashboard/card';
import {
  DrillRunningCard,
  NoClassesCard,
  SchoolSummaryLink,
} from '@/features/dashboard/common-cards';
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

  if (alertActive || role !== 'admin') {
    return <SummaryList title="Home" subtitle={me?.school.name} showAnnouncement />;
  }

  const subtitle = me?.school.name;
  if (dashboard.isPending) {
    return (
      <Screen title="Home" subtitle={subtitle}>
        <Loading />
      </Screen>
    );
  }

  const data = dashboard.data?.role === 'admin' ? dashboard.data : null;
  const cards = homeCards(role, {
    alertActive,
    drillRunning: Boolean(live?.drill),
    hasClasses: data ? data.counts.classes > 0 : true,
    pendingRequests: live?.pendingRequests ?? 0,
  });
  let order = 0;

  function render(card: HomeCard) {
    switch (card) {
      case 'drill':
        return <DrillRunningCard />;
      case 'all_clear':
        return <AllClearCard />;
      case 'school_link':
        return <SchoolSummaryLink />;
      case 'no_classes':
        return <NoClassesCard />;
      default:
        if (!data) return null;
        return <AdminCard card={card} data={data} />;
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
      {!data ? <CardError onRetry={() => void dashboard.refetch()} /> : null}
      {cards.map((card) => (
        <MotionView key={card} entering={enter(order++)}>
          {render(card)}
        </MotionView>
      ))}
    </Screen>
  );
}
