import { RealtimeTokenResponse, type Role } from '@semblee/shared';
import { createClient, type TokenRequest } from '@ably/pubsub-device';
import { api } from './api';
import { queryClient } from './query';

/** Teachers and admins hold a live connection; messages only say what to refetch. */
export function connectRealtime(role: Role, classId: string | null): () => void {
  if (role === 'student') return () => undefined;

  const client = createClient({
    authCallback: (_params, callback) => {
      api('/api/realtime/token', RealtimeTokenResponse)
        .then(({ tokenRequest }) => callback(null, tokenRequest as TokenRequest))
        .catch((error: Error) => callback(error.message, null));
    },
    autoConnect: true,
  });

  const names = ['school:summary', 'plan'];
  if (role === 'admin') names.push('admin');
  if (classId) names.push(`class:${classId}`);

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
