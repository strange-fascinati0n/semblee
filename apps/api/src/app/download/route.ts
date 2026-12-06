import { apkDownloadState, currentApk } from '@/features/landing/apk';

export const dynamic = 'force-dynamic';

/** Forwards to the current APK while EAS keeps it; afterwards back to the install section. */
export function GET(request: Request) {
  if (apkDownloadState(new Date(), currentApk) === 'available') {
    return Response.redirect(currentApk.url, 307);
  }
  return Response.redirect(new URL('/#install', request.url), 307);
}
