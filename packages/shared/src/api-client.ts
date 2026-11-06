import type { z } from 'zod';

export const FRIENDLY_ERROR = 'Something went wrong. Please try again.';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** A malformed response becomes a friendly error instead of a crash on the screen. */
export function parseApiResponse<S extends z.ZodType>(schema: S, json: unknown): z.output<S> {
  const result = schema.safeParse(json);
  if (!result.success) throw new ApiError(FRIENDLY_ERROR, 502, 'bad_response');
  return result.data;
}

export function apiErrorFrom(status: number, body: unknown): ApiError {
  const data = (body ?? {}) as { error?: unknown; message?: unknown };
  const code = typeof data.error === 'string' ? data.error : undefined;
  const message = typeof data.message === 'string' ? data.message : FRIENDLY_ERROR;
  return new ApiError(message, status, code);
}
