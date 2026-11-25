import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner-native';
import type { z } from 'zod';
import { api, errorMessage } from './api';
import { haptic } from './motion';

type QueryOptions = { enabled?: boolean; refetchInterval?: number };

export function useApi<S extends z.ZodType>(
  key: readonly unknown[],
  path: string,
  schema: S,
  options: QueryOptions = {},
) {
  return useQuery({
    queryKey: key,
    queryFn: () => api(path, schema),
    ...options,
  });
}

type SendOptions<V, R> = {
  success?: string | ((result: R) => string);
  onDone?: (result: R, variables: V) => void;
};

/** A write that refreshes everything on screen afterwards and shows failures as a toast. */
export function useSend<V, R>(
  send: (variables: V) => Promise<R>,
  { success, onDone }: SendOptions<V, R> = {},
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: (result, variables) => {
      void client.invalidateQueries();
      if (success) {
        haptic.success();
        toast.success(typeof success === 'string' ? success : success(result));
      }
      onDone?.(result, variables);
    },
    onError: (error) => {
      haptic.error();
      toast.error(errorMessage(error));
    },
  });
}
