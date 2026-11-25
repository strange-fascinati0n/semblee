import { tourSteps, type TourStep } from '@semblee/shared';
import { usePathname, useRouter } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type ReactNode,
} from 'react';
import { BackHandler, type View } from 'react-native';
import type { ScrollRegistry } from '@/components/screen';
import { markTourDone, usePhoneFlags } from '@/features/onboarding/storage';
import { useLive } from '@/lib/live';
import { haptic } from '@/lib/motion';
import { useMe } from '@/lib/session';

export type TargetEntry = { view: ComponentRef<typeof View>; scroll: ScrollRegistry | null };

type TourContextValue = {
  /** null while the tour isn't showing. */
  step: TourStep | null;
  index: number;
  total: number;
  /** Set by the overlay when a step's control isn't on screen. */
  direction: 1 | -1;
  next: () => void;
  back: () => void;
  skip: () => void;
  start: () => void;
  register: (id: string, entry: TargetEntry | null) => void;
  target: (id: string) => TargetEntry | undefined;
};

const TourContext = createContext<TourContextValue | null>(null);

export function useTour() {
  const value = useContext(TourContext);
  if (!value) throw new Error('useTour needs TourProvider');
  return value;
}

/** Same as useTour, but null outside the provider (tab buttons render before it in tests). */
export const useOptionalTour = () => useContext(TourContext);

/**
 * The spotlight tour. Starts once per account on this phone, on a calm Home, after onboarding;
 * "App tour" reopens it. An alert, drill or ring closes it at once: emergencies win.
 */
export function TourProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: me } = useMe();
  const { live } = useLive();
  const flags = usePhoneFlags(me?.id);
  const steps = useMemo(() => (me ? tourSteps(me.role) : []), [me]);
  const [index, setIndex] = useState<number | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  /** Closed with back on step 1: not again until the app opens next. */
  const [held, setHeld] = useState(false);
  const targets = useRef(new Map<string, TargetEntry>());
  const register = useCallback((id: string, entry: TargetEntry | null) => {
    if (entry) targets.current.set(id, entry);
    else targets.current.delete(id);
  }, []);
  const target = useCallback((id: string) => targets.current.get(id), []);

  const emergency = Boolean(live?.alert?.state === 'active' || live?.drill || live?.ring);
  const calmHome = pathname === '/home' && !emergency && Boolean(live);

  const close = useCallback(
    (finished: boolean) => {
      setIndex(null);
      if (finished && me) void markTourDone(me.id);
      else setHeld(true);
    },
    [me],
  );

  // First time on a calm Home after onboarding. An emergency closes it at once, and it comes
  // back from step 1 the next time Home is calm (or the next time the app opens).
  const pending = Boolean(flags.data?.onboarded && !flags.data.tourDone);
  if (emergency && index !== null) setIndex(null);
  if (pending && calmHome && !held && index === null) setIndex(0);

  const value = useMemo<TourContextValue>(() => {
    const go = (to: number, dir: 1 | -1) => {
      setDirection(dir);
      if (to < 0) return close(false);
      if (to >= steps.length) return close(true);
      setIndex(to);
    };
    return {
      step: index === null ? null : (steps[index] ?? null),
      index: index ?? 0,
      total: steps.length,
      direction,
      next: () => {
        if (index === null) return;
        haptic.selection();
        go(index + 1, 1);
      },
      back: () => {
        if (index === null) return;
        haptic.selection();
        go(index - 1, -1);
      },
      skip: () => close(true),
      start: () => {
        if (emergency) return;
        router.navigate('/home');
        setDirection(1);
        setHeld(false);
        setIndex(0);
      },
      register,
      target,
    };
  }, [index, steps, direction, close, emergency, router, register, target]);

  // Android back = Back; on the first step it closes the tour (it comes back next calm Home).
  useEffect(() => {
    if (index === null) return;
    const handler = BackHandler.addEventListener('hardwareBackPress', () => {
      value.back();
      return true;
    });
    return () => handler.remove();
  }, [index, value]);

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}
