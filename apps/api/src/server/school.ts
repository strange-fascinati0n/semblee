import { sameSchool, type SchoolView } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { db } from './db';
import { school } from './db/schema';
import { notFound } from './http';

export async function getSchool(id: string): Promise<SchoolView> {
  const [row] = await db.select().from(school).where(eq(school.id, id));
  if (!row) throw notFound();
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    grades: row.grades,
    evacuationArea: row.evacuationArea,
  };
}

/** A record from another school answers exactly like a missing one. */
export function assertSameSchool<T extends { schoolId: string }>(
  row: T | null | undefined,
  actor: { schoolId: string },
): T {
  if (!row || sameSchool(row.schoolId, actor.schoolId) !== 'allowed') throw notFound();
  return row;
}
