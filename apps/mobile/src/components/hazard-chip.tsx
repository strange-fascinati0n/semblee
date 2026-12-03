import {
  reporterStatusText,
  staffStatusText,
  type CloseReason,
  type HazardStatus,
  type HazardType,
} from '@semblee/shared';
import {
  Archive,
  Bandage,
  Check,
  CircleHelp,
  Clock,
  CloudFog,
  Construction,
  Droplets,
  Eye,
  Flame,
  FlaskConical,
  Siren,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme, type Theme } from '@/lib/theme';

export const HAZARD_ICONS: Record<HazardType, LucideIcon> = {
  fire: Flame,
  smoke: CloudFog,
  gas: FlaskConical,
  electrical: Zap,
  injury: Bandage,
  structural: Construction,
  flooding: Droplets,
  other: CircleHelp,
};

const STATUS_ICONS: Record<HazardStatus, LucideIcon> = {
  new: Clock,
  seen: Eye,
  escalated: Siren,
  resolved: Check,
  closed: Archive,
};

/**
 * Never drill blue; emergency red only for escalated. Gray statuses draw as an outline so their
 * text keeps 4.5:1 in both themes (white on the dark-mode gray would not).
 */
function look(status: HazardStatus, theme: Theme) {
  switch (status) {
    case 'new':
      return { fill: theme.orangeStrong, text: theme.onColor };
    case 'escalated':
      return { fill: theme.red, text: theme.onColor };
    case 'resolved':
      return theme.dark
        ? { fill: theme.safeText, text: theme.onPrimary }
        : { fill: theme.green, text: theme.onColor };
    default:
      return { fill: null, text: theme.text };
  }
}

/** Text plus color, never color alone: the reporter's wording, or staff's with the close reason. */
export function HazardChip({
  status,
  closeReason = null,
  staff,
}: {
  status: HazardStatus;
  closeReason?: CloseReason | null;
  staff: boolean;
}) {
  const theme = useTheme();
  const { fill, text } = look(status, theme);
  const Icon = STATUS_ICONS[status];
  return (
    <View
      className="flex-row items-center gap-1 self-start rounded-full px-3 py-1"
      style={fill ? { backgroundColor: fill } : { borderWidth: 1, borderColor: theme.muted }}
    >
      <Icon size={14} color={text} />
      <Text className="shrink text-xs font-bold" style={{ color: text }}>
        {staff ? staffStatusText(status, closeReason) : reporterStatusText(status)}
      </Text>
    </View>
  );
}
