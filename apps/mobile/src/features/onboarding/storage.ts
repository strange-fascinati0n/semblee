import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { useQuery } from '@tanstack/react-query';
import { queryClient } from '@/lib/query';

/** Kept from the old notifications intro, so nobody is asked twice. */
export const NOTIFICATIONS_ASKED = 'semblee.notifications-asked';
const onboardedKey = (userId: string) => `semblee.onboarded.${userId}`;
const tourKey = (userId: string) => `semblee.tour.${userId}.v1`;

export type PhoneFlags = {
  onboarded: boolean;
  tourDone: boolean;
  notifications: { granted: boolean; canAskAgain: boolean; asked: boolean };
};

async function loadFlags(userId: string): Promise<PhoneFlags> {
  const read = (key: string) => AsyncStorage.getItem(key).catch(() => null);
  const [onboarded, tour, asked, permission] = await Promise.all([
    read(onboardedKey(userId)),
    read(tourKey(userId)),
    read(NOTIFICATIONS_ASKED),
    Notifications.getPermissionsAsync().catch(() => null),
  ]);
  return {
    onboarded: Boolean(onboarded),
    tourDone: Boolean(tour),
    notifications: {
      granted: permission?.status === 'granted',
      canAskAgain: permission?.canAskAgain ?? false,
      asked: Boolean(asked),
    },
  };
}

/** What this phone remembers for this account. Per phone, never sent to the server. */
export function usePhoneFlags(userId: string | undefined) {
  return useQuery({
    queryKey: ['phone-flags', userId],
    queryFn: () => loadFlags(userId!),
    enabled: Boolean(userId),
    staleTime: Infinity,
  });
}

function update(userId: string, change: Partial<PhoneFlags>) {
  queryClient.setQueryData<PhoneFlags>(['phone-flags', userId], (old) =>
    old ? { ...old, ...change } : old,
  );
}

export async function markOnboarded(userId: string) {
  update(userId, { onboarded: true });
  await AsyncStorage.setItem(onboardedKey(userId), '1').catch(() => undefined);
}

export async function markTourDone(userId: string) {
  update(userId, { tourDone: true });
  await AsyncStorage.setItem(tourKey(userId), '1').catch(() => undefined);
}

export async function markNotificationsAsked() {
  await AsyncStorage.setItem(NOTIFICATIONS_ASKED, '1').catch(() => undefined);
}
