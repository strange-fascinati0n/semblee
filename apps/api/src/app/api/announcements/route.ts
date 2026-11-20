import { AnnouncementInput, classDisplayName, type AnnouncementItem } from '@semblee/shared';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { requirePermission, requireUser } from '@/server/authz';
import { db } from '@/server/db';
import { announcement, schoolClass, studentProfile, user } from '@/server/db/schema';
import { forbidden, HttpError, readBody, route } from '@/server/http';
import { sendPush } from '@/server/push';
import { publishChange } from '@/server/realtime';
import { classChannel } from '@semblee/shared';

export const GET = route(async (request) => {
  const viewer = await requireUser(request);
  const rows = await db
    .select({
      item: announcement,
      grade: schoolClass.grade,
      section: schoolClass.section,
      senderName: user.displayName,
    })
    .from(announcement)
    .innerJoin(schoolClass, eq(schoolClass.id, announcement.classId))
    .innerJoin(user, eq(user.id, announcement.senderId))
    .where(
      and(
        eq(announcement.schoolId, viewer.schoolId),
        viewer.role === 'admin' ? undefined : eq(announcement.classId, viewer.classId ?? ''),
      ),
    )
    .orderBy(desc(announcement.createdAt))
    .limit(50);
  const announcements: AnnouncementItem[] = rows.map((row) => ({
    id: row.item.id,
    classId: row.item.classId,
    className: classDisplayName(row.grade, row.section),
    senderName: row.senderName,
    text: row.item.text,
    createdAt: row.item.createdAt,
  }));
  return { announcements };
});

export const POST = route(async (request) => {
  const input = await readBody(request, AnnouncementInput);
  const scope = input.classId
    ? ({ kind: 'class', classId: input.classId } as const)
    : ({ kind: 'all' } as const);
  const sender = await requirePermission(request, 'announcement.send', scope);

  const classes = await db
    .select()
    .from(schoolClass)
    .where(
      and(
        eq(schoolClass.schoolId, sender.schoolId),
        input.classId ? eq(schoolClass.id, input.classId) : isNull(schoolClass.archivedAt),
      ),
    );
  if (classes.length === 0) throw new HttpError(400, 'no_class', 'There are no classes yet.');
  if (sender.role === 'student') throw forbidden();

  const created = await db
    .insert(announcement)
    .values(
      classes.map((item) => ({
        classId: item.id,
        senderId: sender.id,
        text: input.text,
        schoolId: sender.schoolId,
      })),
    )
    .returning();

  await Promise.all(
    created.map(async (row) => {
      const target = classes.find((item) => item.id === row.classId)!;
      const students = await db
        .select({ id: studentProfile.userId })
        .from(studentProfile)
        .where(inArray(studentProfile.classId, [row.classId]));
      await sendPush({
        kind: 'announcement',
        refId: row.id,
        userIds: students.map((student) => student.id),
        channelId: 'general-v1',
        title: `${classDisplayName(target.grade, target.section)} · ${sender.displayName}`,
        body: input.text,
        data: { announcementId: row.id },
      });
    }),
  );
  await publishChange(
    classes.map((item) => classChannel(item.id)),
    'announcement',
  );
  return { ok: true };
});
