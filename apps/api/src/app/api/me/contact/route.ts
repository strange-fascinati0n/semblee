import { EmergencyContactInput } from '@semblee/shared';
import { eq } from 'drizzle-orm';
import { requirePermission, requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { emergencyContact } from '@/server/db/schema';
import { readBody, route } from '@/server/http';

export const GET = route(async (request) => {
  const user = await requireUser(request);
  await requirePermission(request, 'contact.view', { kind: 'own', userId: user.id });
  const [row] = await db
    .select()
    .from(emergencyContact)
    .where(eq(emergencyContact.userId, user.id));
  if (!row) return { contact: null };
  return {
    contact: {
      contactName: row.contactName,
      contactPhone: row.contactPhone,
      relationship: row.relationship,
      medicalNotes: row.medicalNotes,
    },
  };
});

export const PUT = route(async (request) => {
  const user = await requireUser(request);
  await requirePermission(request, 'profile.edit', { kind: 'own', userId: user.id });
  const input = await readBody(request, EmergencyContactInput);
  const values = {
    ...input,
    medicalNotes: input.medicalNotes || null,
    updatedAt: new Date(),
  };
  await db
    .insert(emergencyContact)
    .values({ ...values, userId: user.id })
    .onConflictDoUpdate({ target: emergencyContact.userId, set: values });
  return { ok: true };
});
