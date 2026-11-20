import {
  classDisplayName,
  findRoomAt,
  type MeetupRequestItem,
  type MapData,
} from '@semblee/shared';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { getActiveAlert } from '@/features/alerts/active';
import { backgroundUrls, getPublishedPlan, visiblePins } from '@/features/plan/queries';
import { requirePermission } from '@/server/authz';
import { db } from '@/server/db';
import {
  meetupRequest,
  schoolClass,
  studentLocation,
  studentProfile,
  user,
} from '@/server/db/schema';
import { route } from '@/server/http';

export const GET = route(async (request): Promise<MapData> => {
  const viewer = await requirePermission(request, 'plan.view');
  const [published, alert, pins] = await Promise.all([
    getPublishedPlan(viewer.schoolId),
    getActiveAlert(viewer.schoolId),
    visiblePins(viewer.schoolId, viewer.role, viewer.classId),
  ]);

  let pendingRequests: MeetupRequestItem[] = [];
  if (viewer.role !== 'student') {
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
          eq(meetupRequest.status, 'pending'),
          eq(meetupRequest.schoolId, viewer.schoolId),
          viewer.role === 'admin' ? undefined : eq(meetupRequest.teacherId, viewer.id),
        ),
      );
    pendingRequests = rows.map((row) => ({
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
  }

  let myLocation: MapData['myLocation'] = null;
  if (viewer.role === 'student') {
    const [row] = await db
      .select()
      .from(studentLocation)
      .where(eq(studentLocation.userId, viewer.id))
      .orderBy(desc(studentLocation.sharedAt))
      .limit(1);
    if (row) {
      const level = published?.json.buildings
        .find((building) => building.id === row.buildingId)
        ?.levels.find((item) => item.id === row.levelId);
      const room = level ? findRoomAt(level.rooms, row) : null;
      myLocation = {
        buildingId: row.buildingId,
        levelId: row.levelId,
        x: row.x,
        y: row.y,
        roomId: room?.id ?? null,
        roomName: room?.name ?? null,
        sharedAt: row.sharedAt,
      };
    }
  }

  let studentPins: MapData['studentPins'] = [];
  if (alert && viewer.role !== 'student') {
    const rows = await db
      .select({ location: studentLocation, name: user.displayName })
      .from(studentLocation)
      .innerJoin(user, eq(user.id, studentLocation.userId))
      .where(
        and(
          eq(studentLocation.alertId, alert.id),
          isNull(user.archivedAt),
          viewer.role === 'admin'
            ? undefined
            : inArray(
                studentLocation.userId,
                db
                  .select({ id: studentProfile.userId })
                  .from(studentProfile)
                  .where(
                    eq(
                      studentProfile.classId,
                      viewer.classId ?? '00000000-0000-0000-0000-000000000000',
                    ),
                  ),
              ),
        ),
      );
    studentPins = rows.map((row) => ({
      id: row.location.userId,
      name: row.name,
      buildingId: row.location.buildingId,
      levelId: row.location.levelId,
      x: row.location.x,
      y: row.location.y,
    }));
  }

  return {
    plan: published?.json ?? null,
    version: published?.number ?? null,
    pins,
    pendingRequests,
    myLocation,
    studentPins,
    backgrounds: await backgroundUrls(published?.json ?? null, viewer.schoolId),
  };
});
