import { DEFAULT_SCHOOL_ID } from '../schools/service';

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const TYPES: Record<string, 'jpg' | 'png'> = { 'image/jpeg': 'jpg', 'image/png': 'png' };

export type UploadRequest = { fileName: string; contentType: string; size: number };

export type UploadCheck = { ok: true; ext: 'jpg' | 'png' } | { ok: false; message: string };

export function validateUpload(upload: UploadRequest): UploadCheck {
  const ext = TYPES[upload.contentType];
  if (!ext) return { ok: false, message: 'Use a JPEG or PNG image.' };
  if (upload.size <= 0 || upload.size > MAX_UPLOAD_BYTES) {
    return { ok: false, message: 'The image must be 10 MB or smaller.' };
  }
  if (/[/\\]|\.\./.test(upload.fileName)) {
    return { ok: false, message: 'That file name isn’t allowed.' };
  }
  return { ok: true, ext };
}

/** Plan image keys: `plan/<uuid>` (the first school's, kept for older app builds) or per school. */
export const PLAN_KEY_PATTERN = /^(plan|schools\/[0-9a-f-]{36}\/plan)\/[0-9a-f-]{36}\.(jpg|png)$/;

/**
 * Keys come only from a server-made uuid, never from a user's file name. The first school keeps
 * the old prefix, because app builds from before schools only accept that.
 */
export function uploadKey(uuid: string, ext: 'jpg' | 'png', schoolId: string): string {
  return schoolId === DEFAULT_SCHOOL_ID
    ? `plan/${uuid}.${ext}`
    : `schools/${schoolId}/plan/${uuid}.${ext}`;
}

/** Whether a stored key belongs to this school, so links are only signed for its own files. */
export function keyBelongsToSchool(key: string, schoolId: string): boolean {
  if (!PLAN_KEY_PATTERN.test(key)) return false;
  if (key.startsWith('plan/')) return schoolId === DEFAULT_SCHOOL_ID;
  return key.startsWith(`schools/${schoolId}/plan/`);
}
