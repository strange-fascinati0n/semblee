import { requireUser } from '@/server/authz';
import { route } from '@/server/http';
import { createRealtimeToken, realtimeCapability } from '@/server/realtime';

export const GET = route(async (request) => {
  const user = await requireUser(request);
  const capability = realtimeCapability(user.role, user.classId);
  if (!capability) return { tokenRequest: null };
  return { tokenRequest: await createRealtimeToken(user.id, capability) };
});
