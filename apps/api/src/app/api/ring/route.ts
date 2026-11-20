import { RingInput, ringExpiry } from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { requireStudent } from '@/features/status/target';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { device, ringCommand } from '@/server/db/schema';
import { readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';

export const POST = route(async (request) => {
  const { studentId } = await readBody(request, RingInput);
  const { actor, student } = await requireStudent(request, studentId, 'ring.send');
  const sentAt = new Date();

  // A repeated ring replaces the previous one.
  await db
    .update(ringCommand)
    .set({ expiresAt: sentAt })
    .where(and(eq(ringCommand.studentId, studentId), isNull(ringCommand.dismissedAt)));
  const [row] = await db
    .insert(ringCommand)
    .values({ studentId, sentBy: actor.id, sentAt, expiresAt: ringExpiry(sentAt) })
    .returning({ id: ringCommand.id });

  await sendPush({
    kind: 'ring',
    refId: row!.id,
    userIds: [studentId],
    channelId: 'ring-v1',
    title: 'Your adviser is looking for you',
    body: 'Open SEMBLEE and tap I HEAR IT.',
    data: { ringId: row!.id },
  });
  await classChanged(actor.schoolId, student.classId);

  const devices = await db.select().from(device).where(eq(device.userId, studentId));
  return { id: row!.id, alertsOff: !devices.some((item) => item.notificationsAllowed) };
});
