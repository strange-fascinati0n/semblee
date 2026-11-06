import type { Role } from '@semblee/shared';
import Ably from 'ably';
import { env } from '@/env';

export const CHANNELS = {
  summary: 'school:summary',
  admin: 'admin',
  plan: 'plan',
  class: (classId: string) => `class:${classId}`,
};

/** The Ably key refuses requests with no client identity, so the server always names itself. */
const rest = new Ably.Rest({ key: env.ABLY_API_KEY, clientId: 'semblee-api' });

export type ChangeKind =
  | 'summary'
  | 'roster'
  | 'alert'
  | 'plan'
  | 'pins'
  | 'requests'
  | 'announcement';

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

export function realtimeCapability(role: Role, classId: string | null): Record<string, string[]> | null {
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
