import { LiveResponse, type LiveState, type Me } from '@semblee/shared';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { router, type Href } from 'expo-router';
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { api, syncClock } from './api';
import { flushQueue } from './offline-queue';
import {
  cancelCheckin,
  createChannels,
  listenForNotifications,
  registerDevice,
  scheduleCheckin,
} from './notifications';
import { queryClient } from './query';
import { connectRealtime } from './realtime';
import { useNetwork } from '@/components/network';

const KEY = 'semblee.live';

type LiveContextValue = { live: LiveState | null; stale: boolean };
const LiveContext = createContext<LiveContextValue>({ live: null, stale: false });

export const useLive = () => useContext(LiveContext);

export async function fetchLive(): Promise<LiveState> {
  const live = await api('/api/me/live', LiveResponse);
  await AsyncStorage.setItem(KEY, JSON.stringify(live)).catch(() => undefined);
  return live;
}

async function loadSavedLive(): Promise<LiveState | null> {
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  return raw ? LiveResponse.parse(JSON.parse(raw)) : null;
}

/** 15 s during an alert or drill, 60 s otherwise, and only while the app is open. */
export function LiveProvider({ me, children }: { me: Me; children: ReactNode }) {
  const { online } = useNetwork();

  const { data: saved } = useQuery({
    queryKey: ['live-saved'],
    queryFn: loadSavedLive,
    staleTime: Infinity,
  });
  const { data, isError } = useQuery({
    queryKey: ['live'],
    queryFn: fetchLive,
    refetchIntervalInBackground: false,
    refetchInterval: (query) => {
      const state = query.state.data;
      return state?.alert?.state === 'active' || state?.drill ? 15_000 : 60_000;
    },
  });

  useEffect(() => {
    void createChannels(me.role);
    void syncClock();
    void registerDevice();
    const stop = listenForNotifications(
      () => {
        void queryClient.invalidateQueries();
      },
      (data) => {
        // Message and report pushes open their screen; everything else opens the app as before.
        if (data.conversationId) router.push(`/chat/${data.conversationId}` as Href);
        else if (data.chatReport && me.role === 'admin') router.push('/chat-reports' as Href);
        else if (data.hazardReportId) router.push(`/hazard/${data.hazardReportId}` as Href);
      },
    );
    const disconnect = connectRealtime({
      role: me.role,
      classId: me.classId,
      schoolId: me.school.id,
    });
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void syncClock();
        void registerDevice();
        void queryClient.invalidateQueries({ queryKey: ['live'] });
      }
    });
    return () => {
      stop();
      disconnect();
      subscription.remove();
    };
  }, [me.role, me.classId, me.school.id]);

  useEffect(() => {
    if (online) void flushQueue();
  }, [online]);

  const live = data ?? saved ?? null;
  const active = live?.alert?.state === 'active';
  const interval = live?.checkinIntervalMinutes ?? 5;

  useEffect(() => {
    if (!live) return;
    if (active && live.my?.lastReportAt) void scheduleCheckin(interval);
    if (!active) void cancelCheckin();
  }, [active, interval, live]);

  const value = useMemo(() => ({ live, stale: isError || !online }), [live, isError, online]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}
