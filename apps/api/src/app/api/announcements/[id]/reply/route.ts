import { AnnouncementReplyInput, replyAllowed } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { loadPerson, loadReadable, openDirect, sendMessage } from '@/features/chat/queries';
import { toViewer } from '@/features/chat/viewer';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { announcement } from '@/server/db/schema';
import { HttpError, notFound, readBody, route } from '@/server/http';

/**
 * A student's private reply to an announcement for their class: it goes to whoever sent it,
 * in their one-to-one chat, quoting the announcement. Classmates never see it.
 */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const viewer = toViewer(await requirePermission(request, 'chat.use'));
  const { text } = await readBody(request, AnnouncementReplyInput);
  if (viewer.role !== 'student' || !/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const [row] = await db
    .select()
    .from(announcement)
    .where(and(eq(announcement.id, id), eq(announcement.schoolId, viewer.schoolId)));
  if (!row || row.classId !== viewer.classId) throw notFound();
  const sender = await loadPerson(row.senderId, viewer.schoolId);
  if (!sender || !replyAllowed(viewer, sender)) {
    throw new HttpError(409, 'reply_closed', 'You can’t reply to this announcement anymore.');
  }
  const conversationId = await openDirect(viewer.schoolId, viewer.id, sender.id);
  await sendMessage(viewer, await loadReadable(viewer, conversationId), text, row.id);
  return { conversationId };
});
