import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import {
  Easing,
  FadeIn,
  FadeInUp,
  LinearTransition,
  ReduceMotion,
  type WithSpringConfig,
  type WithTimingConfig,
} from 'react-native-reanimated';

/**
 * Subtle motion only: nothing loops, and everything passes ReduceMotion.System, so with the
 * system's animations turned off things appear instantly.
 */
export const PRESS_SPRING: WithSpringConfig = {
  damping: 18,
  stiffness: 300,
  reduceMotion: ReduceMotion.System,
};

export const SOFT_SPRING: WithSpringConfig = {
  damping: 22,
  stiffness: 220,
  reduceMotion: ReduceMotion.System,
};

export const FAST: WithTimingConfig = {
  duration: 150,
  easing: Easing.out(Easing.quad),
  reduceMotion: ReduceMotion.System,
};

/** Size and position changes, e.g. a growing count bar or a banner collapsing. */
export const layoutTransition = LinearTransition.duration(200).reduceMotion(ReduceMotion.System);

/** Alert, drill and ring surfaces: one short fade and slide down when they appear. */
export const bannerEntering = FadeInUp.duration(150)
  .withInitialValues({ opacity: 0, transform: [{ translateY: -12 }] })
  .reduceMotion(ReduceMotion.System);

export const fadeIn = FadeIn.duration(200).reduceMotion(ReduceMotion.System);

const STAGGER_MS = 30;
const STAGGER_CAP = 8;

/** Fade in and up, staggered 30 ms per item and capped at 8 items (240 ms). */
export function entering(index: number) {
  return FadeInUp.delay(Math.min(index, STAGGER_CAP) * STAGGER_MS)
    .duration(220)
    .reduceMotion(ReduceMotion.System);
}

/**
 * List entrance on first show only. Returns an animation while `ready` turns true for the first
 * time; never again on refetch, a live update or pull-to-refresh.
 */
export function useEntrance(ready = true) {
  const shown = useRef(false);
  useEffect(() => {
    if (ready) shown.current = true;
  }, [ready]);
  return (index: number) => (ready && !shown.current ? entering(index) : undefined);
}

/** A phone without a vibrator, or with haptics off, must never break a tap. */
function quietly(run: () => Promise<unknown>) {
  try {
    void run().catch(() => undefined);
  } catch {
    // Nothing to do: haptics are extra.
  }
}

/** Key moments only; ordinary rows and buttons stay silent. */
export const haptic = {
  selection: () => quietly(() => Haptics.selectionAsync()),
  impact: () => quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  success: () => quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  error: () => quietly(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)),
};

export type HapticKind = 'impact' | 'selection';
