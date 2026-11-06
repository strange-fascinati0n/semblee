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

/** Keys come only from a server-made uuid, never from a user's file name. */
export function uploadKey(uuid: string, ext: 'jpg' | 'png'): string {
  return `plan/${uuid}.${ext}`;
}
