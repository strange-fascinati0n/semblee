import { channelsFor, type Role } from '@semblee/shared';
import { createHttpClient } from '@ably/pubsub-server';
import { env } from '@/env';

/**
 * The server package marks this traffic as a server, so it needs no client ID. Made on first
 * use: building without secrets (CI) loads this file but never publishes.
 */
let client: ReturnType<typeof createHttpClient> | null = null;
const rest = () => (client ??= createHttpClient({ key: env.ABLY_API_KEY }));

export type ChangeKind =
  'summary' | 'roster' | 'alert' | 'plan' | 'pins' | 'requests' | 'announcement' | 'hazards';

/** A small "changed" signal with no names or locations; apps refetch from the API. */
export async function publishChange(channels: string[], kind: ChangeKind): Promise<void> {
  await Promise.all(
    channels.map((channel) =>
      rest()
        .channels.get(channel)
        .publish('changed', { kind })
        .catch(() => console.error('Realtime publish failed')),
    ),
  );
}

/**
 * Subscribe rights for the user's own school only (plus the legacy names older builds use, for
 * the first school). Admins no longer get `class:*`: no app build subscribes to class channels
 * as an admin, and a wildcard would reach other schools' classes.
 */
export function realtimeCapability(user: {
  role: Role;
  classId: string | null;
  schoolId: string;
}): Record<string, string[]> | null {
  const names = channelsFor(user);
  if (names.length === 0) return null;
  return Object.fromEntries(names.map((name) => [name, ['subscribe']]));
}

export function createRealtimeToken(userId: string, capability: Record<string, string[]>) {
  return rest().auth.createTokenRequest({
    clientId: userId,
    capability: JSON.stringify(capability),
    ttl: 60 * 60 * 1000,
  });
}
