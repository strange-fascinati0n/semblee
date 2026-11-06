import { MapResponse, type FloorPlan } from '@semblee/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner-native';
import { useApi } from '@/lib/hooks';
import { useLive } from '@/lib/live';

function firstLevel(plan: FloorPlan | null | undefined) {
  const building = plan?.buildings[0];
  return { buildingId: building?.id ?? '', levelId: building?.levels[0]?.id ?? '' };
}

/** The published map, swapping in silently when a new version appears. */
export function useMap() {
  const { live } = useLive();
  const active = live?.alert?.state === 'active';
  const query = useApi(['map', live?.planVersion], '/api/plan', MapResponse, {
    refetchInterval: active ? 15_000 : 60_000,
  });
  const plan = query.data?.plan ?? null;
  const [choice, setChoice] = useState<{ buildingId: string; levelId: string } | null>(null);
  const seenVersion = useRef<number | null>(null);

  useEffect(() => {
    const version = query.data?.version ?? null;
    if (seenVersion.current !== null && version !== null && version !== seenVersion.current) {
      toast('Map updated');
    }
    seenVersion.current = version;
  }, [query.data?.version]);

  const fallback = firstLevel(plan);
  const validChoice = plan?.buildings
    .find((item) => item.id === choice?.buildingId)
    ?.levels.some((item) => item.id === choice?.levelId);
  const buildingId = validChoice ? choice!.buildingId : fallback.buildingId;
  const levelId = validChoice ? choice!.levelId : fallback.levelId;
  const level = useMemo(
    () =>
      plan?.buildings
        .find((item) => item.id === buildingId)
        ?.levels.find((item) => item.id === levelId),
    [plan, buildingId, levelId],
  );

  return {
    query,
    plan,
    level,
    buildingId,
    levelId,
    select: (nextBuilding: string, nextLevel: string) =>
      setChoice({ buildingId: nextBuilding, levelId: nextLevel }),
  };
}
