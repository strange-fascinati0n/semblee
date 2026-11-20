import { RealtimeTokenResponse, subscribeChannels, type Role } from '@semblee/shared';
import { createClient, type TokenRequest } from '@ably/pubsub-device';
import { api } from './api';
import { queryClient } from './query';

/** Teachers and admins hold a live connection to their own school; messages only say what to refetch. */
export function connectRealtime(user: {
  role: Role;
  classId: string | null;
  schoolId: string;
}): () => void {
  const names = subscribeChannels(user);
  if (names.length === 0) return () => undefined;

  const client = createClient({
    authCallback: (_params, callback) => {
      api('/api/realtime/token', RealtimeTokenResponse)
        .then(({ tokenRequest }) => callback(null, tokenRequest as TokenRequest))
        .catch((error: Error) => callback(error.message, null));
    },
    autoConnect: true,
  });

  const refresh = () => {
    void queryClient.invalidateQueries();
  };
  names.forEach((name) => {
    // A failed connection only means this phone falls back to polling.
    client.channels
      .get(name)
      .subscribe('changed', refresh)
      .catch(() => undefined);
  });
  return () => client.close();
}
