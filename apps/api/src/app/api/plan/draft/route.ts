import { FloorPlanSchema, PLAN_MAX_BYTES } from '@semblee/shared';
import { backgroundUrls, getOrCreateDraft, lockStatus, saveDraft } from '@/features/plan/queries';
import { requirePermission } from '@/server/authz';
import { conflict, HttpError, readBody, route } from '@/server/http';

export const GET = route(async (request) => {
  const admin = await requirePermission(request, 'plan.edit');
  const draft = await getOrCreateDraft(admin.schoolId);
  return {
    plan: draft.json,
    version: draft.number,
    updatedAt: draft.updatedAt,
    backgrounds: await backgroundUrls(draft.json, admin.schoolId),
    lock: await lockStatus(admin.id, admin.schoolId),
  };
});

export const PUT = route(async (request) => {
  const admin = await requirePermission(request, 'plan.edit');
  if (!(await lockStatus(admin.id, admin.schoolId)).heldByMe) {
    throw conflict('Someone else is editing the plan.', 'plan_locked');
  }
  const plan = await readBody(request, FloorPlanSchema);
  if (JSON.stringify(plan).length > PLAN_MAX_BYTES) {
    throw new HttpError(413, 'plan_too_large', 'The plan is too large to save.');
  }
  const saved = await saveDraft(admin.schoolId, plan);
  return { updatedAt: saved.updatedAt };
});
