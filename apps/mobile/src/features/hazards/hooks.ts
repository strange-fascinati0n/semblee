import {
  HazardListResponse,
  MapResponse,
  NATIONAL_HOTLINES,
  type HotlineItem,
} from '@semblee/shared';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';

/** The published plan, from the same cache the Map tab uses. */
export function usePlan() {
  const { live } = useLive();
  const query = useApi(['map', live?.planVersion], '/api/plan', MapResponse);
  return { plan: query.data?.plan ?? null, loaded: Boolean(query.data) };
}

/** Reports in a list; polls every 30 s while the screen is open (admins also get realtime). */
export function useHazards(
  status: 'open' | 'all',
  scope: 'mine' | 'class' = 'mine',
  enabled = true,
) {
  return useApi(
    ['hazards', status, scope],
    `/api/hazard-reports?status=${status}&scope=${scope}`,
    HazardListResponse,
    { refetchInterval: 30_000, enabled },
  );
}

/** The school's first national hotline (911 before 143), else its first hotline. */
export function emergencyHotline(hotlines: HotlineItem[] | undefined): HotlineItem | null {
  if (!hotlines?.length) return null;
  const national = NATIONAL_HOTLINES.map((item) => item.number);
  for (const number of national) {
    const found = hotlines.find((item) => item.number.replace(/\D/g, '') === number);
    if (found) return found;
  }
  return hotlines[0] ?? null;
}
