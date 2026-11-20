import { can, canFlagMissing, ringOutcomeText, type StudentDetail } from '@semblee/shared';
import { and, desc, eq } from 'drizzle-orm';
import { getActiveAlert } from '@/features/alerts/active';
import { getPublishedPlan } from '@/features/plan/queries';
import { attendanceToday, loadStatuses } from '@/features/status/queries';
import { requireStudent } from '@/features/status/target';
import { audit } from '@/server/audit';
import { db } from '@/server/db';
import {
  device,
  emergencyContact,
  missingFlag,
  ringCommand,
  statusReport,
  studentLocation,
  user,
} from '@/server/db/schema';
import { route } from '@/server/http';

const SOURCE = { self: 'Student', teacher: 'Adviser', admin: 'Clinic' } as const;
const STATUS = { safe: 'Safe', needs_help: 'Needs help' } as const;

export const GET = route<{ id: string }>(async (request, { id }) => {
  const { actor, student } = await requireStudent(request, id, 'roster.view');
  const alert = await getActiveAlert(actor.schoolId);
  const attendance = await attendanceToday([id]);

  const [account] = await db.select().from(user).where(eq(user.id, id));
  const [lastRing] = await db
    .select()
    .from(ringCommand)
    .where(eq(ringCommand.studentId, id))
    .orderBy(desc(ringCommand.sentAt))
    .limit(1);
  const devices = await db.select().from(device).where(eq(device.userId, id));

  const base = {
    id,
    name: student.displayName,
    username: account?.username ?? '',
    active: !account?.archivedAt,
    ringText: lastRing ? ringOutcomeText(lastRing, new Date()) : null,
    alertsOff: !devices.some((item) => item.notificationsAllowed),
  };

  if (!alert) {
    const detail: StudentDetail = {
      ...base,
      status: attendance.get(id) ?? 'unmarked',
      note: null,
      canFlagMissing: false,
      openMissing: false,
      history: [],
      location: null,
      contact: null,
    };
    return detail;
  }

  const [statuses, reports, flags, locations] = await Promise.all([
    loadStatuses(alert, [id], attendance),
    db
      .select()
      .from(statusReport)
      .where(and(eq(statusReport.alertId, alert.id), eq(statusReport.userId, id)))
      .orderBy(desc(statusReport.createdAt))
      .limit(20),
    db
      .select()
      .from(missingFlag)
      .where(and(eq(missingFlag.alertId, alert.id), eq(missingFlag.studentId, id))),
    db
      .select()
      .from(studentLocation)
      .where(and(eq(studentLocation.userId, id), eq(studentLocation.alertId, alert.id))),
  ]);

  const history = [
    ...reports.map((report) => ({
      id: report.id,
      text: `${STATUS[report.status]} · ${SOURCE[report.source]}${
        report.lateSync ? ' · sent late' : ''
      }${report.note ? ` · ${report.note}` : ''}`,
      at: report.createdAt,
    })),
    ...flags.flatMap((flag) => [
      { id: `${flag.id}-flag`, text: 'Flagged Missing', at: flag.flaggedAt },
      ...(flag.foundAt
        ? [{ id: `${flag.id}-found`, text: `Found · ${flag.foundNote ?? ''}`, at: flag.foundAt }]
        : []),
    ]),
  ].sort((a, b) => b.at.getTime() - a.at.getTime());

  let location: StudentDetail['location'] = null;
  const scope = { kind: 'class', classId: student.classId } as const;
  if (locations[0] && can(actor, 'location.view', scope, { alertActive: true })) {
    const plan = await getPublishedPlan(actor.schoolId);
    const level = plan?.json.buildings
      .find((building) => building.id === locations[0]!.buildingId)
      ?.levels.find((item) => item.id === locations[0]!.levelId);
    location = {
      buildingId: locations[0].buildingId,
      levelId: locations[0].levelId,
      x: locations[0].x,
      y: locations[0].y,
      levelName: level?.name ?? null,
      roomName: level?.rooms.find((room) => room.id === locations[0]!.roomId)?.name ?? null,
      sharedAt: locations[0].sharedAt,
    };
  }

  let contact: StudentDetail['contact'] = null;
  if (can(actor, 'contact.view', { kind: 'own', userId: id }, { alertActive: true })) {
    const [row] = await db.select().from(emergencyContact).where(eq(emergencyContact.userId, id));
    if (row) {
      contact = {
        contactName: row.contactName,
        contactPhone: row.contactPhone,
        relationship: row.relationship,
        medicalNotes: row.medicalNotes,
      };
      await audit(actor, 'contact.view', id);
    }
  }

  const openMissing = flags.some((flag) => !flag.foundAt);
  const status = statuses.get(id)!;
  const detail: StudentDetail = {
    ...base,
    status: status.status,
    note: status.note,
    canFlagMissing: canFlagMissing(attendance.get(id) ?? null, openMissing),
    openMissing,
    history,
    location,
    contact,
  };
  return detail;
});
