/** The Android build offered on the landing page. Swap these fields when a new production build is made. */
export interface ApkRelease {
  /** EAS build id, for reference. */
  buildId: string;
  url: string;
  version: string;
  sizeMb: number;
  /** When EAS deletes the file (ISO, UTC). */
  expiresAt: string;
}

export const currentApk: ApkRelease = {
  buildId: 'd24290db-eedf-4abe-ba90-df212e6c638b',
  url: 'https://expo.dev/artifacts/eas/1XuKoLyRFOwTHgfbgo9Zecp4lu3XNZ4Zu_K7Q1n-JdA.apk',
  version: '1.0.0',
  sizeMb: 111,
  expiresAt: '2026-12-09T14:45:32Z',
};

export type ApkDownloadState = 'available' | 'expired';

/** The file is offered only while EAS still keeps it; at the expiry instant it counts as gone. */
export function apkDownloadState(now: Date, apk: ApkRelease): ApkDownloadState {
  return now.getTime() < Date.parse(apk.expiresAt) ? 'available' : 'expired';
}
