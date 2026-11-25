import { canReview } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { loadMessages, titleFor } from '@/features/chat/queries';
import { requirePermission } from '@/server/authz';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import { chatReport, conversation } from '@/server/db/schema';
import { notFound, route } from '@/server/http';

async function findReport(id: string, schoolId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const [found] = await db
    .select({ report: chatReport, row: conversation })
    .from(chatReport)
    .innerJoin(conversation, eq(conversation.id, chatReport.conversationId))
    .where(and(eq(chatReport.id, id), eq(chatReport.schoolId, schoolId)));
  if (!found) throw notFound();
  return found;
}

/** A reported chat, read-only. Every view is written to the audit log, never its content. */
export const GET = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'chat.review');
  const { report, row } = await findReport(id, admin.schoolId);
  if (!canReview(admin, true)) throw notFound();
  await audit(admin, 'chat.view', row.id);
  return {
    report: {
      id: report.id,
      conversationId: report.conversationId,
      title: await titleFor(row),
      reason: report.reason,
      createdAt: report.createdAt,
      reviewedAt: report.reviewedAt,
    },
    title: await titleFor(row),
    messages: await loadMessages(row.id, admin.id),
  };
});

/** Marks the report reviewed. */
export const POST = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'chat.review');
  await findReport(id, admin.schoolId);
  await db
    .update(chatReport)
    .set({ reviewedAt: new Date(), reviewedBy: admin.id })
    .where(eq(chatReport.id, id));
  return { ok: true };
});
