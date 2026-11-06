import { eq } from 'drizzle-orm';
import { db } from '@/server/db';
import { alert } from '@/server/db/schema';

export async function getActiveAlert() {
  const [row] = await db.select().from(alert).where(eq(alert.state, 'active'));
  return row ?? null;
}

export async function hasActiveAlert(): Promise<boolean> {
  return (await getActiveAlert()) !== null;
}
