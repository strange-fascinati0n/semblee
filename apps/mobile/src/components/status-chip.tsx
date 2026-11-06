import { STATUS_LABELS, type StatusChip as Chip } from '@semblee/shared';
import { Check } from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme, type Theme } from '@/lib/theme';

export function statusColor(status: Chip | keyof typeof STATUS_LABELS, theme: Theme): string {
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

/** Always text plus color, never color alone. */
export function StatusChip({ status }: { status: Chip }) {
  const theme = useTheme();
  const outline = status === 'present' || status === 'absent' || status === 'unmarked';
  const color = statusColor(status, theme);
  return (
    <View
      className="flex-row items-center gap-1 rounded-full px-3 py-1"
      style={outline ? { borderWidth: 1, borderColor: theme.muted } : { backgroundColor: color }}
    >
      {status === 'found' ? <Check size={14} color="#FFFFFF" /> : null}
      <Text className="text-xs font-bold" style={{ color: outline ? theme.text : theme.onColor }}>
        {STATUS_LABELS[status]}
      </Text>
    </View>
  );
}
