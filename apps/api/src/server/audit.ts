import { db } from './db';
import { auditLog } from './db/schema';

/** Records who looked at whose card and when; never the content. */
export async function audit(
  actor: { id: string; schoolId: string },
  action: string,
  subjectId: string,
): Promise<void> {
  await db
    .insert(auditLog)
    .values({ actorId: actor.id, action, subjectId, schoolId: actor.schoolId });
}
