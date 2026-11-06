import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/server/auth';
import {
  clearSignInFailures,
  recordSignInFailure,
  signInBlocked,
} from '@/server/sign-in-limit';

const handlers = toNextJsHandler(auth);

export const GET = handlers.GET;

export async function POST(request: Request) {
  if (!new URL(request.url).pathname.endsWith('/sign-in/username')) return handlers.POST(request);

  const body = (await request
    .clone()
    .json()
    .catch(() => null)) as { username?: unknown } | null;
  const username = typeof body?.username === 'string' ? body.username : '';

  if (username && (await signInBlocked(username))) {
    return Response.json({ message: 'Too many tries. Wait 5 minutes.' }, { status: 429 });
  }

  const response = await handlers.POST(request);
  if (username) {
    if (response.status === 401) await recordSignInFailure(username);
    if (response.ok) await clearSignInFailures(username);
  }
  return response;
}
