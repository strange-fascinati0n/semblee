import { DIGEST_PUSH_TITLE, lastQuietWindow, MESSAGE_PUSH_BODY } from '@semblee/shared';
import { and, gte, lt } from 'drizzle-orm';
import { env } from '@/env';
import { recipients } from '@/features/chat/queries';
import { db } from '@/server/db';
import { conversation, conversationMember, conversationRead, message } from '@/server/db/schema';
import { forbidden, route } from '@/server/http';
import { sendPush } from '@/server/push';

/**
 * 6:00 AM Manila: one "You have new messages" push to everyone who got a message during quiet
 * hours (9 PM–6 AM) and hasn't read that chat since. No names, no text.
 */
export const GET = route(async (request) => {
  if (request.headers.get('authorization') !== `Bearer ${env.CRON_SECRET}`) throw forbidden();
  const { start, end } = lastQuietWindow(new Date());
  const quiet = await db
    .select()
    .from(message)
    .where(and(gte(message.createdAt, start), lt(message.createdAt, end)));
  if (quiet.length === 0) return { users: 0 };

  const [rows, members, reads] = await Promise.all([
    db.select().from(conversation),
    db.select().from(conversationMember),
    db.select().from(conversationRead),
  ]);
  const byId = new Map(rows.map((row) => [row.id, row]));
  const readAt = new Map(
    reads.map((read) => [`${read.conversationId}:${read.userId}`, read.lastReadAt]),
  );
  const users = new Set<string>();
  for (const item of quiet) {
    const row = byId.get(item.conversationId);
    if (!row || row.archivedAt) continue;
    const ref = {
      kind: row.kind,
      classId: row.classId,
      memberIds: members.filter((m) => m.conversationId === row.id).map((m) => m.userId),
    };
    for (const userId of await recipients(row, ref, item.senderId)) {
      const last = readAt.get(`${row.id}:${userId}`);
      if (!last || last < item.createdAt) users.add(userId);
    }
  }
  await sendPush({
    kind: 'message',
    refId: null,
    userIds: [...users],
    channelId: 'messages-v1',
    title: DIGEST_PUSH_TITLE,
    body: MESSAGE_PUSH_BODY,
    data: {},
  });
  return { users: users.size };
});
