import { classChannel, publishChannels } from '@semblee/shared';
import { publishChange, type ChangeKind } from './realtime';

/** Tells one school's open apps that a class's data changed. Carries no personal data. */
export function classChanged(
  schoolId: string,
  classId: string | null,
  kind: ChangeKind = 'roster',
) {
  const channels = publishChannels(schoolId, ['summary', 'admin']);
  if (classId) channels.push(classChannel(classId));
  return publishChange(channels, kind);
}
