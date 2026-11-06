import { MeResponse, OkResponse } from '@semblee/shared';
import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from './api';
import { authClient } from './auth';
import { queryClient } from './query';

export function useMe(enabled = true) {
  return useQuery({ queryKey: ['me'], queryFn: () => api('/api/me', MeResponse), enabled });
}

/**
 * Waits for the fresh account. Invalidating isn't enough: no screen is watching `me` here, so the
 * entry screen would read the old copy and send the person through the same step again.
 */
export function refreshMe() {
  return queryClient.refetchQueries({ queryKey: ['me'] });
}

export async function signOut() {
  await authClient.signOut().catch(() => undefined);
  queryClient.clear();
}

export function useAcceptConsent() {
  return useMutation({
    mutationFn: () => api('/api/me/consent', OkResponse, { method: 'POST' }),
    onSuccess: refreshMe,
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: (body: { currentPassword: string; newPassword: string }) =>
      api('/api/me/password', OkResponse, { method: 'POST', body }),
    onSuccess: refreshMe,
  });
}
