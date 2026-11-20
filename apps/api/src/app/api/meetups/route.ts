import {
  classDisplayName,
  MeetupRequestInput,
  publishChannels,
  type MeetupRequestItem,
} from '@semblee/shared';
import { and, desc, eq } from 'drizzle-orm';
import { requireClassAccess, requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { meetupRequest, schoolClass, user } from '@/server/db/schema';
import { forbidden, HttpError, readBody, route } from '@/server/http';
import { publishChange } from '@/server/realtime';

export const GET = route(async (request) => {
  const viewer = await requireUser(request);
  if (viewer.role === 'student') throw forbidden();
  const rows = await db
    .select({
      item: meetupRequest,
      teacherName: user.displayName,
      grade: schoolClass.grade,
      section: schoolClass.section,
    })
    .from(meetupRequest)
    .innerJoin(user, eq(user.id, meetupRequest.teacherId))
    .innerJoin(schoolClass, eq(schoolClass.id, meetupRequest.classId))
    .where(
      and(
        eq(meetupRequest.schoolId, viewer.schoolId),
        viewer.role === 'admin' ? undefined : eq(meetupRequest.teacherId, viewer.id),
      ),
    )
    .orderBy(desc(meetupRequest.createdAt))
    .limit(100);
  const requests: MeetupRequestItem[] = rows.map((row) => ({
    id: row.item.id,
    teacherName: row.teacherName,
    classId: row.item.classId,
    className: classDisplayName(row.grade, row.section),
    buildingId: row.item.buildingId,
    levelId: row.item.levelId,
    x: row.item.x,
    y: row.item.y,
    note: row.item.note,
    status: row.item.status,
    reviewNote: row.item.reviewNote,
    createdAt: row.item.createdAt,
  }));
  return { requests };
});

export const POST = route(async (request) => {
  const viewer = await requireUser(request);
  if (!viewer.classId) throw new HttpError(400, 'no_class', 'You have no advisory class yet.');
  await requireClassAccess(request, 'meetup.request', viewer.classId);
  const input = await readBody(request, MeetupRequestInput);
  await db.insert(meetupRequest).values({
    ...input,
    note: input.note || null,
    teacherId: viewer.id,
    classId: viewer.classId,
    schoolId: viewer.schoolId,
  });
  await publishChange(publishChannels(viewer.schoolId, ['admin']), 'requests');
  return { ok: true };
});
