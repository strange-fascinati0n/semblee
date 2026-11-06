import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  DraftResponse,
  FloorPlanSchema,
  LockResponse,
  OkResponse,
  PLAN_WARN_BYTES,
  type DraftData,
  type FloorPlan,
} from '@semblee/shared';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner-native';
import { z } from 'zod';
import { api, isOffline } from '@/lib/api';
import { useNetwork } from '@/components/network';

const KEY = 'semblee.plan-draft';
const AUTOSAVE_MS = 2_000;
const HEARTBEAT_MS = 2 * 60_000;
const MAX_UNDO = 100;

export type SaveState = 'saved' | 'saving' | 'offline';

const Saved = z.object({ updatedAt: z.coerce.date() });

/** The draft with undo, 2 s autosave, a phone copy when offline, and the edit lock. */
export function useDraft() {
  const { online } = useNetwork();
  const [plan, setPlan] = useState<FloorPlan | null>(null);
  const [backgrounds, setBackgrounds] = useState<Record<string, string>>({});
  const [lock, setLock] = useState<DraftData['lock'] | null>(null);
  const [save, setSave] = useState<SaveState>('saved');
  const [error, setError] = useState<unknown>(null);
  const [counts, setCounts] = useState({ past: 0, future: 0 });
  const past = useRef<FloorPlan[]>([]);
  const future = useRef<FloorPlan[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dirty = useRef(false);
  const latest = useRef<FloorPlan | null>(null);
  const warned = useRef(false);

  const canEdit = lock?.heldByMe ?? false;

  const flush = useCallback(async () => {
    if (!latest.current || !dirty.current) return;
    const body = latest.current;
    setSave('saving');
    try {
      await api('/api/plan/draft', Saved, { method: 'PUT', body });
      dirty.current = false;
      await AsyncStorage.removeItem(KEY).catch(() => undefined);
      setSave('saved');
    } catch (failure) {
      if (isOffline(failure)) {
        await AsyncStorage.setItem(KEY, JSON.stringify(body)).catch(() => undefined);
        setSave('offline');
      } else {
        toast.error('The draft couldn’t be saved.');
        setSave('offline');
      }
    }
  }, []);

  const acquire = useCallback(async (takeOver: boolean) => {
    const next = await api('/api/plan/lock', LockResponse, {
      method: 'POST',
      body: { takeOver },
    });
    setLock(next);
    return next;
  }, []);

  const load = useCallback(async () => {
    try {
      await acquire(false);
      const draft = await api('/api/plan/draft', DraftResponse);
      const raw = await AsyncStorage.getItem(KEY).catch(() => null);
      const local = raw ? FloorPlanSchema.safeParse(JSON.parse(raw)) : null;
      const value = local?.success ? local.data : draft.plan;
      latest.current = value;
      if (local?.success) dirty.current = true;
      setPlan(value);
      setBackgrounds(draft.backgrounds);
      setLock(draft.lock);
    } catch (failure) {
      setError(failure);
    }
  }, [acquire]);

  useEffect(() => {
    // Loading is what starts this screen; the state it sets arrives after the await.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  useEffect(() => {
    if (!canEdit) return;
    const beat = setInterval(() => void acquire(false).catch(() => undefined), HEARTBEAT_MS);
    return () => {
      clearInterval(beat);
      void flush();
      void api('/api/plan/lock', OkResponse, { method: 'DELETE' }).catch(() => undefined);
    };
  }, [canEdit, acquire, flush]);

  useEffect(() => {
    if (online && dirty.current) void flush();
  }, [online, flush]);

  const schedule = useCallback(
    (next: FloorPlan) => {
      latest.current = next;
      dirty.current = true;
      setSave('saving');
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), AUTOSAVE_MS);
      if (!warned.current && JSON.stringify(next).length > PLAN_WARN_BYTES) {
        warned.current = true;
        toast('This plan is getting large. Keep it under 2 MB.');
      }
    },
    [flush],
  );

  /** Every committed change: one undo step. Live previews use `preview`. */
  const commit = useCallback(
    (next: FloorPlan, before?: FloorPlan) => {
      const previous = before ?? latest.current;
      if (previous) past.current = [...past.current, previous].slice(-MAX_UNDO);
      future.current = [];
      setCounts({ past: past.current.length, future: 0 });
      setPlan(next);
      schedule(next);
    },
    [schedule],
  );

  const preview = useCallback((next: FloorPlan) => setPlan(next), []);

  const undo = useCallback(() => {
    const previous = past.current.pop();
    if (!previous || !latest.current) return;
    future.current.push(latest.current);
    setCounts({ past: past.current.length, future: future.current.length });
    setPlan(previous);
    schedule(previous);
  }, [schedule]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next || !latest.current) return;
    past.current.push(latest.current);
    setCounts({ past: past.current.length, future: future.current.length });
    setPlan(next);
    schedule(next);
  }, [schedule]);

  return {
    plan,
    backgrounds,
    setBackgrounds,
    lock,
    canEdit,
    acquire,
    save,
    error,
    commit,
    preview,
    undo,
    redo,
    canUndo: counts.past > 0,
    canRedo: counts.future > 0,
    flush,
    reload: load,
    committed: () => latest.current,
  };
}
