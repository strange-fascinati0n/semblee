import { correctDeviceTime, DeviceInput, OkResponse, type Role } from '@semblee/shared';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance as I, AndroidNotificationVisibility as V } from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Linking, Platform } from 'react-native';
import type { z } from 'zod';
import { api, getClockOffset } from './api';

export const CHANNELS = {
  alerts: 'alerts-v1',
  ring: 'ring-v1',
  checkin: 'checkin-v1',
  drills: 'drills-v1',
  general: 'general-v1',
  messages: 'messages-v1',
  hazards: 'hazards-v1',
} as const;

const BACKGROUND_TASK = 'semblee-push-received';
const CHECKIN_ID = 'semblee-checkin';

/** Sounds are fixed once a channel exists: change them only by adding a new versioned id. */
export async function createChannels(role: Role): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    // Admins only: hazard reports come to the health office. Reuses the bundled ring sound.
    // Private on a locked screen, because the body names the student who reported.
    role === 'admin'
      ? Notifications.setNotificationChannelAsync(CHANNELS.hazards, {
          name: 'Hazard reports',
          importance: I.MAX,
          sound: 'ring.wav',
          vibrationPattern: [0, 500, 200, 500],
          lockscreenVisibility: V.PRIVATE,
        })
      : null,
    Notifications.setNotificationChannelAsync(CHANNELS.alerts, {
      name: 'Emergency alerts',
      importance: I.MAX,
      sound: 'alarm.wav',
      vibrationPattern: [0, 800, 300, 800, 300, 800, 300, 800],
      lockscreenVisibility: V.PUBLIC,
      lightColor: '#D32F2F',
    }),
    Notifications.setNotificationChannelAsync(CHANNELS.ring, {
      name: 'Ring from your adviser',
      importance: I.MAX,
      sound: 'ring.wav',
      vibrationPattern: [0, 500, 200, 500],
      lockscreenVisibility: V.PUBLIC,
    }),
    Notifications.setNotificationChannelAsync(CHANNELS.checkin, {
      name: 'Check-in reminders',
      importance: I.HIGH,
      sound: 'checkin.wav',
      lockscreenVisibility: V.PUBLIC,
    }),
    Notifications.setNotificationChannelAsync(CHANNELS.drills, {
      name: 'Drills',
      importance: I.DEFAULT,
      sound: 'drill.wav',
      lightColor: '#1565C0',
    }),
    Notifications.setNotificationChannelAsync(CHANNELS.general, {
      name: 'Announcements and requests',
      importance: I.DEFAULT,
    }),
    // Says who wrote, never what; quiet hours are kept by the server.
    Notifications.setNotificationChannelAsync(CHANNELS.messages, {
      name: 'Messages',
      importance: I.DEFAULT,
    }),
  ]);
}

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function report(deliveryId: unknown, event: 'received' | 'opened') {
  if (typeof deliveryId !== 'string') return;
  const at = new Date(correctDeviceTime(Date.now(), getClockOffset()));
  await api('/api/push/received', OkResponse, {
    method: 'POST',
    body: { deliveryId, event, at },
  }).catch(() => undefined);
}

/**
 * Best effort: Android may not run this when the app is closed, so a missing receipt in
 * `push_delivery` means "unknown", not "not delivered".
 */
TaskManager.defineTask(BACKGROUND_TASK, async ({ data }) => {
  const payload = data as { notification?: { data?: { deliveryId?: unknown } } } | undefined;
  await report(payload?.notification?.data?.deliveryId, 'received');
});

export type PushData = {
  kind?: string;
  alertId?: string;
  ringId?: string;
  ended?: string;
  conversationId?: string;
  chatReport?: string;
  hazardReportId?: string;
};

export function listenForNotifications(
  onData: (data: PushData) => void,
  /** A tap on the notification, after onData. */
  onOpen?: (data: PushData) => void,
): () => void {
  const received = Notifications.addNotificationReceivedListener((notification) => {
    const data = notification.request.content.data as PushData & { deliveryId?: unknown };
    void report(data.deliveryId, 'received');
    onData(data);
  });
  const opened = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as PushData & { deliveryId?: unknown };
    void report(data.deliveryId, 'opened');
    onData(data);
    onOpen?.(data);
  });
  void Notifications.registerTaskAsync(BACKGROUND_TASK).catch(() => undefined);
  return () => {
    received.remove();
    opened.remove();
  };
}

/** Clearing a ring's notification also stops its sound, which plays to the end otherwise. */
export async function clearRingNotification(ringId: string) {
  const shown = await Notifications.getPresentedNotificationsAsync();
  const rings = shown.filter((item) => item.request.content.data?.ringId === ringId);
  await Promise.all(
    rings.map((item) => Notifications.dismissNotificationAsync(item.request.identifier)),
  );
}

export async function notificationsAllowed(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

export async function requestNotifications(): Promise<boolean> {
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

export const openNotificationSettings = () => Linking.openSettings();

/** Registers this phone, recording honestly whether notifications are allowed. */
export async function registerDevice(): Promise<boolean> {
  const allowed = await notificationsAllowed();
  const projectId = Constants.expoConfig?.extra?.eas?.projectId as string | undefined;
  try {
    const { data: expoPushToken } = await Notifications.getExpoPushTokenAsync({ projectId });
    const body: z.input<typeof DeviceInput> = {
      expoPushToken,
      notificationsAllowed: allowed,
      platform: Platform.OS,
      appVersion: Constants.expoConfig?.version ?? 'unknown',
    };
    await api('/api/devices', OkResponse, { method: 'POST', body });
  } catch {
    // Push may be unavailable on this device; the app still works by polling.
  }
  return allowed;
}

/** Repeats while an alert is active, and works with the app closed. */
export async function scheduleCheckin(intervalMinutes: number): Promise<void> {
  await Notifications.cancelScheduledNotificationAsync(CHECKIN_ID).catch(() => undefined);
  await Notifications.scheduleNotificationAsync({
    identifier: CHECKIN_ID,
    content: {
      title: 'Still safe?',
      body: 'Tap to check in',
      sound: 'checkin.wav',
      data: { kind: 'checkin' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.max(60, intervalMinutes * 60),
      repeats: true,
      channelId: CHANNELS.checkin,
    },
  });
}

export const cancelCheckin = () =>
  Notifications.cancelScheduledNotificationAsync(CHECKIN_ID).catch(() => undefined);
