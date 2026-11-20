import {
  classChannel,
  classDisplayName,
  MeetupReviewInput,
  publishChannels,
} from '@semblee/shared';
import { and, eq, isNull } from 'drizzle-orm';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import { meetupRequest, pin, schoolClass } from '@/server/db/schema';
import { conflict, notFound, readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';
import { publishChange } from '@/server/realtime';

export const POST = route<{ id: string }>(async (request, { id }) => {
  const admin = await requirePermission(request, 'meetup.review');
  const input = await readBody(request, MeetupReviewInput);
  const [row] = await db
    .select()
    .from(meetupRequest)
    .where(and(eq(meetupRequest.id, id), eq(meetupRequest.schoolId, admin.schoolId)));
  if (!row) throw notFound();
  if (row.status !== 'pending') throw conflict('This request was already reviewed.');

  const approved = input.decision === 'approve';
  const x = input.x ?? row.x;
  const y = input.y ?? row.y;
  await db
    .update(meetupRequest)
    .set({
      status: approved ? 'approved' : 'rejected',
      reviewedBy: admin.id,
      reviewNote: input.reviewNote || null,
      reviewedAt: new Date(),
      x,
      y,
    })
    .where(eq(meetupRequest.id, id));

  if (approved) {
    const [target] = await db.select().from(schoolClass).where(eq(schoolClass.id, row.classId));
    const label = `${classDisplayName(target!.grade, target!.section)} meet-up`;
    const location = { buildingId: row.buildingId, levelId: row.levelId, x, y };
    const [existing] = await db
      .select({ id: pin.id })
      .from(pin)
      .where(and(eq(pin.classId, row.classId), eq(pin.kind, 'meetup'), isNull(pin.archivedAt)));
    if (existing) {
      await db
        .update(pin)
        .set({ ...location, label })
        .where(eq(pin.id, existing.id));
    } else {
      await db.insert(pin).values({
        ...location,
        kind: 'meetup',
        label,
        classId: row.classId,
        createdBy: admin.id,
        schoolId: admin.schoolId,
      });
    }
  }

  await sendPush({
    kind: 'request',
    refId: id,
    userIds: [row.teacherId],
    channelId: 'general-v1',
    title: approved ? 'Meet-up point approved' : 'Meet-up point not approved',
    body: approved
      ? 'Your class meet-up point is on the map.'
      : (input.reviewNote ?? 'The health office rejected this request.'),
  });
  await publishChange(
    [...publishChannels(admin.schoolId, ['plan', 'admin']), classChannel(row.classId)],
    'pins',
  );
  return { ok: true };
});
