import type { ChatReportItem } from '@semblee/shared';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '@/server/db';
import { chatReport, conversation } from '@/server/db/schema';
import { titleFor } from './queries';

export async function listReports(schoolId: string): Promise<ChatReportItem[]> {
  const rows = await db
    .select({ report: chatReport, row: conversation })
    .from(chatReport)
    .innerJoin(conversation, eq(conversation.id, chatReport.conversationId))
    .where(and(eq(chatReport.schoolId, schoolId), eq(conversation.schoolId, schoolId)))
    .orderBy(desc(chatReport.createdAt))
    .limit(100);
  return Promise.all(
    rows.map(async ({ report, row }) => ({
      id: report.id,
      conversationId: report.conversationId,
      title: await titleFor(row),
      reason: report.reason,
      createdAt: report.createdAt,
      reviewedAt: report.reviewedAt,
    })),
  );
}
