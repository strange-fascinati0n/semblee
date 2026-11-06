import { CHANNELS, publishChange, type ChangeKind } from './realtime';

/** Tells open apps that a class's data changed. Carries no personal data. */
export function classChanged(classId: string | null, kind: ChangeKind = 'roster') {
  const channels = [CHANNELS.summary, CHANNELS.admin];
  if (classId) channels.push(CHANNELS.class(classId));
  return publishChange(channels, kind);
}
