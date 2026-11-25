import type { AlertType } from '@semblee/shared';
import { Activity, Flame, HeartPulse, TriangleAlert, type LucideIcon } from 'lucide-react-native';

/** One icon per alert type, shared by the banner, the history list and alert screens. */
export const ALERT_ICONS: Record<AlertType, LucideIcon> = {
  fire: Flame,
  earthquake: Activity,
  medical: HeartPulse,
  other: TriangleAlert,
};
