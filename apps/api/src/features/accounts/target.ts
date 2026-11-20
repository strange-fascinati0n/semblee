import { canManageUser, type ManagedUser, type Role } from '@semblee/shared';
import { and, eq } from 'drizzle-orm';
import { advisoryClassId } from './queries';
import { requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { user } from '@/server/db/schema';
import { forbidden, notFound } from '@/server/http';

/** Loads the person being managed and checks the chain of ownership. Another school's is missing. */
export async function requireManagedUser(request: Request, id: string) {
  const actor = await requireUser(request);
  const [row] = await db
    .select()
    .from(user)
    .where(and(eq(user.id, id), eq(user.schoolId, actor.schoolId)));
  if (!row) throw notFound();
  const role = row.role as Role;
  const target: ManagedUser = { id, role, classId: await advisoryClassId(id, role) };
  if (!canManageUser(actor, target)) throw forbidden();
  return { actor, target };
}
