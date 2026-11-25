import {
  ALERT_TYPE_LABELS,
  bannerKind,
  formatCountdown,
  formatTime,
  SEVERITY_META,
} from '@semblee/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ChevronDown, ChevronUp } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { toast } from 'sonner-native';
import { ALERT_ICONS } from '@/components/alert-icons';
import { Field } from '@/components/field';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { MotionView } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/api';
import { useLive } from '@/lib/live';
import { sendOrQueue } from '@/lib/offline-queue';
import { bannerEntering, layoutTransition } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

function useNow(active: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

/** On top of every tab. Collapses to a thin bar but can't be dismissed while active. */
export function AlertBanner() {
  const theme = useTheme();
  const router = useRouter();
  const client = useQueryClient();
  const { live } = useLive();
  const alert = live?.alert ?? null;
  const kind = bannerKind(alert, new Date());
  const now = useNow(kind === 'active');
  const [collapsed, setCollapsed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [note, setNote] = useState('');
  const [tapped, setTapped] = useState<{ alertId: string; status: 'safe' | 'needs_help' } | null>(
    null,
  );
  const pending = tapped?.alertId === alert?.id ? tapped?.status : null;

  if (!alert || kind === 'none') return null;

  if (kind === 'all_clear') {
    return (
      <Appear>
        <View className="bg-safe p-4">
          <Text className="text-lg font-extrabold text-white">ALL CLEAR · You may return</Text>
          {alert.endNote ? <Text className="text-white">{alert.endNote}</Text> : null}
        </View>
      </Appear>
    );
  }
  if (kind === 'cancelled') {
    return (
      <Appear>
        <View className="p-4" style={{ backgroundColor: theme.chipGray }}>
          <Text className="text-lg font-bold text-white">Alert cancelled (false alarm)</Text>
        </View>
      </Appear>
    );
  }

  const severity = SEVERITY_META[alert.severity];
  const Icon = ALERT_ICONS[alert.type];
  const title = `${ALERT_TYPE_LABELS[alert.type]} · ${severity.label}`.toUpperCase();
  const place = alert.targetBuildingName ? ` · ${alert.targetBuildingName}` : '';
  const my = live?.my;
  const status = pending ?? my?.status;
  const remaining = my?.nextCheckinAt ? my.nextCheckinAt.getTime() - now : null;
  const overdue = my?.status === 'overdue' && !pending;

  async function report(reported: 'safe' | 'needs_help', text?: string) {
    setTapped({ alertId: alert!.id, status: reported });
    try {
      const result = await sendOrQueue('/api/status', {
        alertId: alert!.id,
        status: reported,
        note: text || undefined,
      });
      if (result === 'queued') toast('Will send when online');
      if (reported === 'needs_help') {
        toast.success('Help requested · your adviser and the clinic were notified');
      }
      await client.invalidateQueries({ queryKey: ['live'] });
    } catch (error) {
      setTapped(null);
      toast.error(errorMessage(error));
    }
  }

  const background = overdue ? theme.orangeStrong : severity.background;
  const text = overdue ? theme.onColor : severity.text;

  if (collapsed) {
    return (
      <Appear>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Expand alert"
          onPress={() => setCollapsed(false)}
          className="min-h-12 flex-row items-center gap-2 px-4"
          style={{ backgroundColor: background }}
        >
          <Icon size={18} color={text} />
          <Text className="flex-1 font-bold" style={{ color: text }}>
            {title}
            {place}
          </Text>
          <ChevronDown size={20} color={text} />
        </Pressable>
      </Appear>
    );
  }

  const marked = status === 'safe' || status === 'found';

  return (
    <Appear>
      <View
        className="gap-1 p-4"
        style={{
          backgroundColor: background,
          ...(marked ? { borderLeftWidth: 8, borderLeftColor: theme.green } : {}),
        }}
      >
        <View className="flex-row items-center gap-2">
          <Icon size={20} color={text} />
          <Text className="flex-1 font-extrabold" style={{ color: text }}>
            {title}
            {place}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Collapse alert"
            onPress={() => setCollapsed(true)}
            className="h-12 w-12 items-center justify-center"
          >
            <ChevronUp size={22} color={text} />
          </Pressable>
        </View>
        {overdue ? (
          <Text className="text-lg font-extrabold" style={{ color: text }}>
            CHECK IN NOW · you’re overdue
          </Text>
        ) : null}
        <Text style={{ color: text }}>{alert.message}</Text>
        {live?.meetup ? <Text style={{ color: text }}>Meet-up: {live.meetup.label}</Text> : null}
        {alert.updatedAt ? (
          <Text className="text-sm" style={{ color: text }}>
            Updated {formatTime(alert.updatedAt)}
          </Text>
        ) : null}
        {marked && remaining !== null ? (
          <Text className="font-bold" style={{ color: text }}>
            You’re marked SAFE · next check-in {formatCountdown(remaining)}
          </Text>
        ) : !overdue && remaining !== null ? (
          <Text className="font-semibold" style={{ color: text }}>
            Next check-in in {formatCountdown(remaining)}
          </Text>
        ) : null}
        {status === 'needs_help' ? (
          <Text className="font-bold" style={{ color: text }}>
            Help requested · your adviser and the clinic were notified
          </Text>
        ) : null}
        {status === 'missing' ? (
          <Text className="font-bold" style={{ color: text }}>
            Your adviser marked you Missing. Tap I AM SAFE, then find your adviser.
          </Text>
        ) : null}
        <View className="mt-2 gap-2">
          <Button
            size="lg"
            className="bg-safe active:bg-safe"
            haptic="impact"
            onPress={() => void report('safe')}
            accessibilityLabel="I am safe"
          >
            <Text className="text-lg font-extrabold text-white">I AM SAFE</Text>
          </Button>
          <Button
            size="lg"
            variant="outline"
            className="border-2 bg-white active:bg-white"
            // Set here, because the outline variant's dark mode fill would hide the red text.
            style={{ borderColor: theme.red, backgroundColor: '#FFFFFF' }}
            haptic="impact"
            onPress={() => setHelpOpen(true)}
            accessibilityLabel="Need help"
          >
            <Text className="text-lg font-extrabold" style={{ color: theme.red }}>
              NEED HELP
            </Text>
          </Button>
        </View>
        <Sheet open={helpOpen} onClose={() => setHelpOpen(false)} title="Need help">
          <Field
            label="Note (optional)"
            value={note}
            onChangeText={setNote}
            maxLength={200}
            multiline
            className="min-h-20 py-3"
            textAlignVertical="top"
          />
          <Button
            variant="outline"
            onPress={() => {
              setHelpOpen(false);
              router.push('/map?share=1');
            }}
          >
            <Text>Share my location</Text>
          </Button>
          <Button
            variant="destructive"
            haptic="impact"
            onPress={() => {
              setHelpOpen(false);
              void report('needs_help', note);
              setNote('');
            }}
          >
            <Text>Send</Text>
          </Button>
        </Sheet>
      </View>
    </Appear>
  );
}

/** One short fade and slide down when it first appears; collapsing animates its height. */
function Appear({ children }: { children: React.ReactNode }) {
  return (
    <MotionView entering={bannerEntering} layout={layoutTransition} className="overflow-hidden">
      {children}
    </MotionView>
  );
}
