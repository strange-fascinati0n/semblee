import type { CurrentUser } from '@/server/authz';
import type { Viewer } from './queries';

export function toViewer(user: CurrentUser): Viewer {
  return {
    id: user.id,
    role: user.role,
    classId: user.classId,
    schoolId: user.schoolId,
    displayName: user.displayName,
  };
}
