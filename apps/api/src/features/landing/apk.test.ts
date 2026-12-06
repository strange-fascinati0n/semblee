import { describe, expect, it } from 'vitest';
import { apkDownloadState, currentApk, type ApkRelease } from './apk';

const apk: ApkRelease = { ...currentApk, expiresAt: '2026-12-09T14:45:00Z' };

describe('apkDownloadState', () => {
  it('offers the file before it expires', () => {
    expect(apkDownloadState(new Date('2026-12-07T01:00:00Z'), apk)).toBe('available');
  });

  it('treats the expiry instant as expired', () => {
    expect(apkDownloadState(new Date('2026-12-09T14:45:00Z'), apk)).toBe('expired');
  });

  it('stays expired afterwards', () => {
    expect(apkDownloadState(new Date('2026-12-10T00:00:00Z'), apk)).toBe('expired');
  });

  it('uses a valid expiry date for the current build', () => {
    expect(Number.isNaN(Date.parse(currentApk.expiresAt))).toBe(false);
  });
});
