import { STATUS_LABELS, type StatusChip as Chip } from '@semblee/shared';
import {
  Check,
  CircleDashed,
  CircleHelp,
  Clock,
  HandHelping,
  Minus,
  UserX,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme, type Theme } from '@/lib/theme';

type StatusKey = Chip | keyof typeof STATUS_LABELS;

export function statusColor(status: StatusKey, theme: Theme): string {
  switch (status) {
    case 'safe':
    case 'found':
      return theme.green;
    case 'needs_help':
      return theme.red;
    case 'overdue':
      return theme.orangeStrong;
    case 'missing':
      return theme.darkRed;
    default:
      return theme.chipGray;
  }
}

/** One icon per status, always next to the text: the icon is extra, never the only signal. */
export const STATUS_ICONS: Record<keyof typeof STATUS_LABELS, LucideIcon> = {
  missing: UserX,
  needs_help: HandHelping,
  overdue: Clock,
  found: Check,
  safe: Check,
  unknown: CircleHelp,
  absent: Minus,
  present: Check,
  unmarked: CircleDashed,
};

/** Always text plus color, never color alone. */
export function StatusChip({ status }: { status: Chip }) {
  const theme = useTheme();
  const outline = status === 'present' || status === 'absent' || status === 'unmarked';
  const color = statusColor(status, theme);
  const Icon = STATUS_ICONS[status];
  const textColor = outline ? theme.text : theme.onColor;
  return (
    <View
      className="flex-row items-center gap-1 rounded-full px-3 py-1"
      style={outline ? { borderWidth: 1, borderColor: theme.muted } : { backgroundColor: color }}
    >
      <Icon size={14} color={textColor} />
      <Text className="text-xs font-bold" style={{ color: textColor }}>
        {STATUS_LABELS[status]}
      </Text>
    </View>
  );
}
