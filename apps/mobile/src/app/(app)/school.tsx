import { Stack } from 'expo-router';
import { SummaryList } from '@/features/summary/summary-list';

/** Every role's view of the whole school: what Home showed before the dashboards. */
export default function SchoolSummary() {
  return (
    <>
      <Stack.Screen options={{ title: 'School summary' }} />
      <SummaryList showSchoolName />
    </>
  );
}
