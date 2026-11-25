import { SummaryList } from '@/features/summary/summary-list';
import { useMe } from '@/lib/session';

/** During an active alert Home is today's summary, unchanged; the dashboards come next. */
export default function Home() {
  const { data: me } = useMe();
  return <SummaryList title="Home" subtitle={me?.school.name} showAnnouncement />;
}
