import { sql } from 'drizzle-orm';
import { db } from '@/server/db';
import { storageReachable } from '@/server/storage';

export async function GET() {
  const database = await db
    .execute(sql`select 1`)
    .then(() => true)
    .catch(() => false);
  const storage = await storageReachable();
  return Response.json({ ok: database && storage, db: database, storage });
}
