import type { Role } from '@semblee/shared';
import { createHttpClient } from '@ably/pubsub-server';
import { env } from '@/env';

export const CHANNELS = {
  summary: 'school:summary',
  admin: 'admin',
  plan: 'plan',
  class: (classId: string) => `class:${classId}`,
};

/** The server package marks this traffic as a server, so it needs no client ID. */
const rest = createHttpClient({ key: env.ABLY_API_KEY });

export type ChangeKind =
  'summary' | 'roster' | 'alert' | 'plan' | 'pins' | 'requests' | 'announcement';

/** A small "changed" signal with no names or locations; apps refetch from the API. */
export async function publishChange(channels: string[], kind: ChangeKind): Promise<void> {
  await Promise.all(
    channels.map((channel) =>
      rest.channels
        .get(channel)
        .publish('changed', { kind })
        .catch(() => console.error('Realtime publish failed')),
    ),
  );
}

export function realtimeCapability(
  role: Role,
  classId: string | null,
): Record<string, string[]> | null {
  if (role === 'admin') {
    return {
      [CHANNELS.summary]: ['subscribe'],
      [CHANNELS.admin]: ['subscribe'],
      [CHANNELS.plan]: ['subscribe'],
      'class:*': ['subscribe'],
    };
  }
  if (role === 'teacher') {
    const capability: Record<string, string[]> = {
      [CHANNELS.summary]: ['subscribe'],
      [CHANNELS.plan]: ['subscribe'],
    };
    if (classId) capability[CHANNELS.class(classId)] = ['subscribe'];
    return capability;
  }
  return null;
}

export function createRealtimeToken(userId: string, capability: Record<string, string[]>) {
  return rest.auth.createTokenRequest({
    clientId: userId,
    capability: JSON.stringify(capability),
    ttl: 60 * 60 * 1000,
  });
}
