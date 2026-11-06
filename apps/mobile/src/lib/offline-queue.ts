import AsyncStorage from '@react-native-async-storage/async-storage';
import { OkResponse } from '@semblee/shared';
import { api, isOffline } from './api';
import { queryClient } from './query';

const KEY = 'semblee.queue';

export type QueuedAction = {
  id: string;
  path: string;
  method: string;
  body: Record<string, unknown>;
  deviceTime: string;
};

let queue: QueuedAction[] | null = null;
let flushing = false;
const listeners = new Set<(count: number) => void>();

async function load(): Promise<QueuedAction[]> {
  if (queue) return queue;
  const raw = await AsyncStorage.getItem(KEY).catch(() => null);
  queue = raw ? (JSON.parse(raw) as QueuedAction[]) : [];
  return queue;
}

async function persist(items: QueuedAction[]) {
  queue = items;
  await AsyncStorage.setItem(KEY, JSON.stringify(items)).catch(() => undefined);
  listeners.forEach((listener) => listener(items.length));
}

export function subscribeQueue(listener: (count: number) => void) {
  listeners.add(listener);
  void load().then((items) => listener(items.length));
  return () => {
    listeners.delete(listener);
  };
}

/** Sends now, or keeps the action to send in order once the connection returns. */
export async function sendOrQueue(
  path: string,
  body: Record<string, unknown>,
  method = 'POST',
): Promise<'sent' | 'queued'> {
  const deviceTime = new Date().toISOString();
  try {
    await api(path, OkResponse, { method, body: { ...body, deviceTime } });
    return 'sent';
  } catch (error) {
    if (!isOffline(error)) throw error;
    const items = await load();
    await persist([
      ...items,
      {
        id: `${Date.now()}-${items.length}`,
        path,
        method,
        body: { ...body, queued: true },
        deviceTime,
      },
    ]);
    return 'queued';
  }
}

export async function flushQueue(): Promise<void> {
  if (flushing) return;
  flushing = true;
  try {
    let items = await load();
    while (items.length > 0) {
      const [next, ...rest] = items;
      try {
        await api(next!.path, OkResponse, {
          method: next!.method,
          body: { ...next!.body, deviceTime: next!.deviceTime },
        });
      } catch (error) {
        if (isOffline(error)) return;
        // A permanent refusal must not block the actions behind it.
      }
      await persist(rest);
      items = rest;
    }
    await queryClient.invalidateQueries();
  } finally {
    flushing = false;
  }
}
