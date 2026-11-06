import { z } from 'zod';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const forbidden = () => new HttpError(403, 'forbidden', 'You can’t do that.');
export const notFound = () => new HttpError(404, 'not_found', 'Not found.');
export const conflict = (message: string, code = 'conflict') => new HttpError(409, code, message);

type RouteContext<P> = { params: Promise<P> };

/** Wraps a route handler: turns thrown errors into small JSON responses with no detail leaked. */
export function route<P = Record<string, never>>(
  handler: (request: Request, params: P) => Promise<unknown>,
) {
  return async (request: Request, context: RouteContext<P>): Promise<Response> => {
    try {
      const result = await handler(request, await context.params);
      return result instanceof Response ? result : Response.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof HttpError) {
        return Response.json(
          { error: error.code, message: error.message },
          { status: error.status },
        );
      }
      if (error instanceof z.ZodError) {
        return Response.json(
          { error: 'invalid_input', message: 'Please check what you entered.' },
          { status: 400 },
        );
      }
      console.error('Unhandled route error', error instanceof Error ? error.name : 'unknown');
      return Response.json(
        { error: 'server_error', message: 'Something went wrong. Please try again.' },
        { status: 500 },
      );
    }
  };
}

export async function readBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.output<S>> {
  const json: unknown = await request.json().catch(() => null);
  return schema.parse(json);
}
