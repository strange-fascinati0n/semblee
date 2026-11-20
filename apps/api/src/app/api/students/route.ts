import { CreateStudentInput, suggestUsername } from '@semblee/shared';
import { freeUsername, temporaryPassword } from '@/features/accounts/service';
import { createAccount } from '@/server/accounts';
import { requireClassAccess, requireUser } from '@/server/authz';
import { classChanged } from '@/server/changes';
import { db } from '@/server/db';
import { studentProfile } from '@/server/db/schema';
import { conflict, HttpError, readBody, route } from '@/server/http';
import { getSchool } from '@/server/school';

export const POST = route(async (request) => {
  const input = await readBody(request, CreateStudentInput);
  const viewer = await requireUser(request);
  const classId = input.classId ?? viewer.classId;
  if (!classId) throw new HttpError(400, 'no_class', 'Choose a class first.');
  const actor = await requireClassAccess(request, 'student.manage', classId);

  const username =
    input.username ??
    (await freeUsername(
      suggestUsername((await getSchool(actor.schoolId)).code, input.firstName, input.lastName),
    ));
  if (input.username && (await freeUsername(input.username)) !== input.username) {
    const free = await freeUsername(input.username);
    throw conflict(`That username is taken. Try ${free}.`, 'username_taken');
  }

  const displayName = `${input.firstName} ${input.lastName}`;
  const password = temporaryPassword();
  const id = await createAccount({
    schoolId: actor.schoolId,
    username,
    displayName,
    role: 'student',
    password,
    mustChangePassword: true,
  });
  await db.insert(studentProfile).values({
    userId: id,
    classId,
    firstName: input.firstName,
    lastName: input.lastName,
  });
  await classChanged(actor.schoolId, classId);
  return { id, username, displayName, temporaryPassword: password };
});
