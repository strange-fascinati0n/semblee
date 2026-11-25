import { ChatReportInput } from '@semblee/shared';
import { loadReadable } from '@/features/chat/queries';
import { toViewer } from '@/features/chat/viewer';
import { listAdminIds } from '@/features/status/queries';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { chatReport } from '@/server/db/schema';
import { readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

/** Any person in a chat may report it; admins can then read it, each view recorded. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const viewer = toViewer(await requirePermission(request, 'chat.use'));
  const { reason } = await readBody(request, ChatReportInput);
  await loadReadable(viewer, id);
  await db
    .insert(chatReport)
    .values({ conversationId: id, reporterId: viewer.id, reason, schoolId: viewer.schoolId });
  const admins = (await listAdminIds(viewer.schoolId)).filter((adminId) => adminId !== viewer.id);
  await sendPush({
    kind: 'report',
    refId: id,
    userIds: admins,
    channelId: 'general-v1',
    title: 'A chat was reported',
    body: 'Open More → Reported chats to review it.',
    data: { chatReport: '1' },
  }).catch(() => console.error('Report push failed'));
  return { ok: true };
});
