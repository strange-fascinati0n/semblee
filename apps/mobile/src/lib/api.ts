import {
  ApiError,
  FRIENDLY_ERROR,
  apiErrorFrom,
  clockOffsetMs,
  parseApiResponse,
  TimeResponse,
} from '@semblee/shared';
import type { z } from 'zod';
import { authClient } from './auth';
import { API_URL } from './config';

type Options = { method?: string; body?: unknown };

async function send(path: string, { method = 'GET', body }: Options): Promise<Response> {
  const headers: Record<string, string> = {};
  const cookie = await authClient.getCookie();
  if (cookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers,
      credentials: 'omit',
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('You’re offline.', 0, 'offline');
  }
}

export async function api<S extends z.ZodType>(
  path: string,
  schema: S,
  options: Options = {},
): Promise<z.output<S>> {
  const response = await send(path, options);
  const json: unknown = await response.json().catch(() => null);
  if (!response.ok) throw apiErrorFrom(response.status, json);
  return parseApiResponse(schema, json);
}

export const isOffline = (error: unknown) => error instanceof ApiError && error.code === 'offline';

export function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : FRIENDLY_ERROR;
}

let clockOffset = 0;

/** Learns how far this phone's clock is from the server's. */
export async function syncClock(): Promise<void> {
  const sentAtDevice = Date.now();
  const { now } = await api('/api/time', TimeResponse).catch(() => ({ now: 0 }));
  if (now)
    clockOffset = clockOffsetMs({ sentAtDevice, serverTime: now, receivedAtDevice: Date.now() });
}

export const getClockOffset = () => clockOffset;
