/** Dev database only. `--scenario alert` adds an active alert with every status represented. */
import { randomBytes } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assertDevDb } from './assert-dev-db';
import { loadLocalEnv } from './load-env';

loadLocalEnv();
assertDevDb();

const FIRST =
  'Ana Jomar Kyla Mark Lia Paolo Bea Miguel Rina Carlo Tess Enzo Mika Noel Ivy Rafa Gia Leo Nina Dan'.split(
    ' ',
  );
const LAST = 'Cruz Reyes Lim Santos Garcia Torres Ramos Flores Bautista Mendoza'.split(' ');

function secretPassword(): string {
  return `${randomBytes(8).toString('hex')}a1`;
}

function square(x: number, y: number, w: number, h: number) {
  return [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ];
}

async function main() {
  const {
    defaultPlan,
    manilaDateKey,
    ROOM_COLORS,
    applyStagePrefix,
    DEFAULT_SCHOOL_ID,
    NATIONAL_HOTLINES,
  } = await import('@semblee/shared');
  const { createAccount } = await import('../src/server/accounts');
  const { db } = await import('../src/server/db');
  const s = await import('../src/server/db/schema');
  const { sql } = await import('drizzle-orm');

  await db.execute(sql`truncate table
    "user", class, floor_plan_version, hotline, alert, setting, rate_limit, verification
    restart identity cascade`);

  const passwords = {
    admin: secretPassword(),
    teacher: secretPassword(),
    student: secretPassword(),
    srccAdmin: secretPassword(),
    srccTeacher: secretPassword(),
    srccStudent: secretPassword(),
  };
  const account = (
    username: string,
    displayName: string,
    role: 'admin' | 'teacher' | 'student',
    password: string,
    schoolId: string = DEFAULT_SCHOOL_ID,
  ) =>
    createAccount({ schoolId, username, displayName, role, password, mustChangePassword: false });

  const adminId = await account('nsantos', 'Nurse Santos', 'admin', passwords.admin);
  const reyesId = await account('jreyes', 'Mr. Reyes', 'teacher', passwords.teacher);
  const dizonId = await account('mdizon', 'Ms. Dizon', 'teacher', secretPassword());

  const [newton] = await db
    .insert(s.schoolClass)
    .values({ grade: 11, section: 'Newton', adviserId: reyesId })
    .returning();
  const [curie] = await db
    .insert(s.schoolClass)
    .values({ grade: 12, section: 'Curie', adviserId: dizonId })
    .returning();

  const studentIds: string[] = [];
  const classOf: Record<string, string> = {};
  for (let i = 0; i < 40; i++) {
    const long = i === 3;
    const firstName = long ? 'Maria Fernanda Concepcion Isabella' : FIRST[i % FIRST.length]!;
    const lastName = long ? 'Villanueva-Dela Cruz y Bonifacio' : LAST[i % LAST.length]!;
    const username = long ? 'maria.villanueva' : i === 0 ? 'ana.cruz' : `student${i}`;
    const classId = i < 20 ? newton!.id : curie!.id;
    const id = await account(
      username,
      `${firstName} ${lastName}`,
      'student',
      i === 0 ? passwords.student : secretPassword(),
    );
    await db.insert(s.studentProfile).values({ userId: id, classId, firstName, lastName });
    studentIds.push(id);
    classOf[id] = classId;
  }

  await db.update(s.user).set({ consentAcceptedAt: new Date() });

  const today = manilaDateKey(new Date());
  await db.insert(s.attendance).values(
    studentIds.map((studentId, i) => ({
      studentId,
      date: today,
      status: i === 7 || i === 25 ? ('absent' as const) : ('present' as const),
      markedBy: i < 20 ? reyesId : dizonId,
    })),
  );

  const plan = defaultPlan();
  const main = plan.buildings[0]!;
  main.levels.forEach((level, index) => {
    level.exits = [{ id: `${level.id}-exit`, x: 0, y: 5, label: 'Stairs exit' }];
    if (level.name === 'Rooftop') return;
    const floor = index + 1;
    level.rooms = [
      {
        id: `${level.id}-hall`,
        name: 'Hallway',
        type: 'hallway',
        color: ROOM_COLORS.hallway,
        polygon: square(0, 4, 30, 2),
      },
      ...[1, 2, 3].map((n) => ({
        id: `${level.id}-r${n}`,
        name: `Room ${floor}0${n}`,
        type: 'classroom' as const,
        color: ROOM_COLORS.classroom,
        polygon: square((n - 1) * 10, 6, 10, 8),
        capacity: 40,
      })),
    ];
    level.stairs = [{ id: `${level.id}-st`, x: 0, y: 0, width: 3, height: 4 }];
    level.doors = [{ id: `${level.id}-d1`, x: 5, y: 6, rotation: 0, width: 1 }];
    level.labels = [{ id: `${level.id}-l1`, x: 12, y: 2, text: `${level.name} wing` }];
  });
  const grounds = plan.buildings[1]!.levels[0]!;
  grounds.exits = [{ id: 'gate-exit', x: 0, y: 20, label: 'Gate' }];
  grounds.rooms = [
    {
      id: 'oval',
      name: 'Oval',
      type: 'outdoor',
      color: ROOM_COLORS.outdoor,
      polygon: square(5, 5, 50, 30),
    },
    {
      id: 'parking',
      name: 'Parking',
      type: 'outdoor',
      color: ROOM_COLORS.outdoor,
      polygon: square(60, 5, 20, 15),
    },
  ];

  await db.insert(s.floorPlanVersion).values({
    number: 1,
    status: 'published',
    json: plan,
    publishedAt: new Date(),
    publishedBy: adminId,
  });

  await db.insert(s.pin).values([
    {
      kind: 'assembly',
      label: 'Oval north',
      buildingId: 'grounds',
      levelId: 'grounds-out',
      x: 20,
      y: 10,
      createdBy: adminId,
    },
    {
      kind: 'safe_zone',
      label: 'Gym lobby',
      buildingId: 'main',
      levelId: 'main-1f',
      x: 25,
      y: 5,
      createdBy: adminId,
    },
    {
      kind: 'exit',
      label: 'East exit',
      buildingId: 'main',
      levelId: 'main-1f',
      x: 29,
      y: 5,
      createdBy: adminId,
    },
    {
      kind: 'meetup',
      label: '11-Newton meet-up',
      buildingId: 'grounds',
      levelId: 'grounds-out',
      x: 15,
      y: 12,
      classId: newton!.id,
      createdBy: adminId,
    },
  ]);

  await db.insert(s.hotline).values([
    { name: 'School Clinic', number: '09000000001', description: 'Sample number', sortOrder: 0 },
    { name: 'Fire Station', number: '0200000000', description: 'Sample number', sortOrder: 1 },
    { name: 'Barangay Hall', number: '09000000002', description: 'Sample number', sortOrder: 2 },
  ]);

  await db.insert(s.setting).values({ schoolId: DEFAULT_SCHOOL_ID });

  // A second school with test data only: its own admin, classes, hotlines and no floor plan.
  const [srcc] = await db
    .insert(s.school)
    .values({
      name: 'Senator Renato "Compañero" Cayetano Memorial Science and Technology High School',
      code: 'srcc',
      grades: [7, 8, 9, 10, 11, 12],
    })
    .onConflictDoUpdate({ target: s.school.code, set: { archivedAt: null } })
    .returning();
  const srccId = srcc!.id;
  await account('srcc.rdeleon', 'Nurse De Leon', 'admin', passwords.srccAdmin, srccId);
  const penarandaId = await account(
    'srcc.lpenaranda',
    'Ms. Liza Peñaranda',
    'teacher',
    passwords.srccTeacher,
    srccId,
  );
  const aquinoId = await account(
    'srcc.baquino',
    'Mr. Ben Aquino',
    'teacher',
    secretPassword(),
    srccId,
  );
  const [rizal] = await db
    .insert(s.schoolClass)
    .values({ grade: 7, section: 'Rizal', adviserId: penarandaId, schoolId: srccId })
    .returning();
  const [mabini] = await db
    .insert(s.schoolClass)
    .values({ grade: 12, section: 'Mabini', adviserId: aquinoId, schoolId: srccId })
    .returning();
  const srccStudents: [string, string, string][] = [
    ['Niño', 'Dela Cruz', 'srcc.nino.delacruz'],
    ['Andrea', 'Santiago', 'srcc.andrea.santiago'],
    ['Paolo', 'Ibañez', 'srcc.paolo.ibanez'],
    ['Joy', 'Manalo', 'srcc.joy.manalo'],
    ['Kris', 'Valdez', 'srcc.kris.valdez'],
    ['Lea', 'Ocampo', 'srcc.lea.ocampo'],
    ['Marco', 'Villar', 'srcc.marco.villar'],
    ['Rose', 'Tan', 'srcc.rose.tan'],
  ];
  for (const [i, [firstName, lastName, username]] of srccStudents.entries()) {
    const id = await account(
      username,
      `${firstName} ${lastName}`,
      'student',
      i === 0 ? passwords.srccStudent : secretPassword(),
      srccId,
    );
    const classId = i < 4 ? rizal!.id : mabini!.id;
    await db.insert(s.studentProfile).values({ userId: id, classId, firstName, lastName });
  }
  await db.update(s.user).set({ consentAcceptedAt: new Date() });
  await db
    .insert(s.hotline)
    .values(NATIONAL_HOTLINES.map((item, i) => ({ ...item, sortOrder: i, schoolId: srccId })));
  await db.insert(s.setting).values({ schoolId: srccId });

  // Hazard reports, one per row of the case table. Ana (student 0) has 2 open, so a third
  // filing reaches the limit of 3.
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000);
  const [pastAlert] = await db
    .insert(s.alert)
    .values({
      type: 'fire',
      severity: 'critical',
      message: applyStagePrefix(
        'Smoke reported at Chem lab. Follow staff directions.',
        'prelaunch',
      ),
      state: 'ended',
      startedBy: adminId,
      startedAt: hoursAgo(50),
      endedAt: hoursAgo(49),
      endedBy: adminId,
    })
    .returning();
  const secondFloor = main.levels[1]!;
  const tagsciSchool = DEFAULT_SCHOOL_ID;
  const ana = studentIds[0]!;
  const hazard = (
    row: Partial<typeof s.hazardReport.$inferInsert> &
      Pick<typeof s.hazardReport.$inferInsert, 'reporterId' | 'type' | 'where'>,
  ) => ({ schoolId: tagsciSchool, classId: classOf[row.reporterId] ?? null, ...row });
  await db.insert(s.hazardReport).values([
    hazard({
      reporterId: ana,
      type: 'smoke',
      where: 'Chem lab, near the fume hood',
      note: 'Smells like burning plastic.',
      buildingId: main.id,
      levelId: secondFloor.id,
      createdAt: hoursAgo(0.2),
    }),
    hazard({
      reporterId: ana,
      type: 'electrical',
      where: 'Socket by the back door of Room 101',
      buildingId: main.id,
      levelId: main.levels[0]!.id,
      status: 'seen',
      seenAt: hoursAgo(0.5),
      seenBy: adminId,
      createdAt: hoursAgo(0.8),
    }),
    hazard({
      reporterId: studentIds[1]!,
      type: 'fire',
      where: 'Chem lab',
      buildingId: main.id,
      levelId: secondFloor.id,
      status: 'escalated',
      seenAt: hoursAgo(50),
      seenBy: adminId,
      reviewedAt: hoursAgo(50),
      reviewedBy: adminId,
      alertId: pastAlert!.id,
      createdAt: hoursAgo(50.1),
    }),
    hazard({
      reporterId: ana,
      type: 'flooding',
      where: 'Girls’ restroom, ground floor',
      status: 'resolved',
      reviewNote: 'Maintenance fixed the pipe. Thank you for telling us.',
      seenAt: hoursAgo(26),
      seenBy: adminId,
      reviewedAt: hoursAgo(25),
      reviewedBy: adminId,
      createdAt: hoursAgo(27),
    }),
    ...(['no_action', 'duplicate', 'false_report'] as const).map((closeReason, i) =>
      hazard({
        reporterId: studentIds[21 + i]!,
        type: 'other',
        where: `Covered court, bleachers row ${i + 1}`,
        status: 'closed',
        closeReason,
        reviewNote: i === 0 ? 'We checked: it was a loose tarp.' : null,
        seenAt: hoursAgo(30),
        seenBy: adminId,
        reviewedAt: hoursAgo(29),
        reviewedBy: adminId,
        createdAt: hoursAgo(31 + i),
      }),
    ),
    hazard({
      reporterId: reyesId,
      classId: newton!.id,
      type: 'structural',
      where: 'Cracked ceiling panel above the Newton room door',
      createdAt: hoursAgo(3),
    }),
    hazard({
      reporterId: studentIds[3]!,
      type: 'gas',
      // 120 characters: the longest "where" allowed.
      where:
        'Science building annex, third floor laboratory storage room beside the eyewash station, behind the locked metal cabinets',
      note: 'Strong chemical smell since second period; a few classmates felt dizzy and went to the clinic already.',
      createdAt: hoursAgo(1.5),
    }),
  ]);
  await db.insert(s.hazardReport).values({
    schoolId: srccId,
    reporterId: penarandaId,
    classId: rizal!.id,
    type: 'injury',
    where: 'SRCC gym, near the stage',
    createdAt: hoursAgo(2),
  });

  if (process.argv.includes('--scenario') && process.argv.includes('alert')) {
    const startedAt = new Date(Date.now() - 8 * 60_000);
    const [row] = await db
      .insert(s.alert)
      .values({
        type: 'fire',
        severity: 'critical',
        message: applyStagePrefix(
          'Evacuate using the nearest stairs. Go to the oval.',
          'prelaunch',
        ),
        targetBuildingId: 'main',
        startedBy: adminId,
        startedAt,
      })
      .returning();
    const alertId = row!.id;
    const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

    await db.insert(s.statusReport).values(
      studentIds.flatMap((userId, i): (typeof s.statusReport.$inferInsert)[] => {
        if (i === 1 || i === 2 || i === 21) return []; // Unknown turns Overdue; 8 min have passed
        if (i === 4) {
          return [
            {
              alertId,
              userId,
              status: 'needs_help' as const,
              source: 'self' as const,
              note: 'Hurt ankle',
              createdAt: minutesAgo(2),
            },
          ];
        }
        if (i === 5) {
          return [
            {
              alertId,
              userId,
              status: 'safe' as const,
              source: 'self' as const,
              createdAt: minutesAgo(7),
            },
          ];
        }
        if (i === 7 || i === 25) return [];
        return [
          {
            alertId,
            userId,
            status: 'safe' as const,
            source: 'self' as const,
            createdAt: minutesAgo(1),
          },
        ];
      }),
    );
    await db
      .insert(s.missingFlag)
      .values({ alertId, studentId: studentIds[2]!, flaggedBy: reyesId });
    await db.insert(s.studentLocation).values({
      userId: studentIds[0]!,
      alertId,
      buildingId: 'main',
      levelId: 'main-3f',
      x: 12,
      y: 9,
      roomId: 'main-3f-r2',
    });
  }

  const file = join(import.meta.dirname, '../.env.local');
  const lines = readFileSync(file, 'utf8')
    .split(/\r?\n/)
    .filter((line) => !line.startsWith('SEED_'));
  lines.push(
    `SEED_ADMIN_USERNAME=nsantos`,
    `SEED_ADMIN_PASSWORD=${passwords.admin}`,
    `SEED_TEACHER_USERNAME=jreyes`,
    `SEED_TEACHER_PASSWORD=${passwords.teacher}`,
    `SEED_STUDENT_USERNAME=ana.cruz`,
    `SEED_STUDENT_PASSWORD=${passwords.student}`,
    `SEED_SRCC_ADMIN_USERNAME=srcc.rdeleon`,
    `SEED_SRCC_ADMIN_PASSWORD=${passwords.srccAdmin}`,
    `SEED_SRCC_TEACHER_USERNAME=srcc.lpenaranda`,
    `SEED_SRCC_TEACHER_PASSWORD=${passwords.srccTeacher}`,
    `SEED_SRCC_STUDENT_USERNAME=srcc.nino.delacruz`,
    `SEED_SRCC_STUDENT_PASSWORD=${passwords.srccStudent}`,
    '',
  );
  appendFileSync(file, '');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(file, lines.join('\n'));
  console.log(
    'Seeded TagSci (1 admin, 2 teachers, 2 classes, 40 students, plan, pins, hotlines) and SRCC (1 admin, 2 teachers, 2 classes, 8 students, national hotlines).',
  );
  process.exit(0);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
