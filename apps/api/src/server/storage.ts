import {
  GetObjectCommand,
  HeadBucketCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { uploadKey, validateUpload, type UploadRequest } from '@semblee/shared';
import { randomUUID } from 'node:crypto';
import { env } from '@/env';
import { HttpError } from './http';

const client = new S3Client({
  region: env.S3_REGION,
  endpoint: env.S3_ENDPOINT,
  credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
});

export async function createUploadUrl(schoolId: string, upload: UploadRequest) {
  const check = validateUpload(upload);
  if (!check.ok) throw new HttpError(400, 'invalid_upload', check.message);

  const key = uploadKey(randomUUID(), check.ext, schoolId);
  const command = new PutObjectCommand({
    Bucket: env.S3_BUCKET,
    Key: key,
    ContentType: upload.contentType,
    ContentLength: upload.size,
  });
  return { key, url: await getSignedUrl(client, command, { expiresIn: 300 }) };
}

/** Short-lived read link, for signed-in users only. */
export function getDownloadUrl(key: string): Promise<string> {
  return getSignedUrl(client, new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }), {
    expiresIn: 3600,
  });
}

export async function storageReachable(): Promise<boolean> {
  try {
    await client.send(new HeadBucketCommand({ Bucket: env.S3_BUCKET }));
    return true;
  } catch {
    return false;
  }
}
