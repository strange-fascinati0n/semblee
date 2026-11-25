import { useQueryClient } from '@tanstack/react-query';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { toast } from 'sonner-native';
import { Button } from '@/components/ui/button';
import { MotionView } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { errorMessage } from '@/lib/api';
import { useLive } from '@/lib/live';
import { sendOrQueue } from '@/lib/offline-queue';
import { useMe } from '@/lib/session';
import { bannerEntering, layoutTransition } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

const WHITE = { color: '#FFFFFF' };

/** Always blue, so a drill can never be mistaken for a real alert. A real alert replaces it. */
export function DrillBanner() {
  const theme = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const client = useQueryClient();
  const { data: me } = useMe();
  const { live } = useLive();
  const drill = live?.drill ?? null;
  const [tappedId, setTappedId] = useState<string | null>(null);

  if (!drill || live?.alert?.state === 'active') return null;

  const place = drill.scope === 'school' ? 'Whole school' : drill.className;
  const state = tappedId === drill.id && drill.myState === 'waiting' ? 'reached' : drill.myState;

  async function reach(id: string) {
    setTappedId(id);
    try {
      const result = await sendOrQueue(`/api/drills/${id}/reach`, {});
      if (result === 'queued') toast('Saved. It will send when you’re back online.');
      await client.invalidateQueries({ queryKey: ['live'] });
    } catch (failure) {
      setTappedId(null);
      toast.error(errorMessage(failure));
    }
  }

  if (me?.role !== 'student') {
    // The Drills tab already shows the running drill, so a link to it would be doubled.
    if (pathname === '/drills') return null;
    return (
      <Appear>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open the running drill"
          onPress={() => router.navigate('/drills' as Href)}
          className="min-h-12 justify-center px-4 py-2"
          style={{ backgroundColor: theme.drill }}
        >
          <Text className="font-bold" style={WHITE}>
            DRILL · {place} · Tap to open
          </Text>
        </Pressable>
      </Appear>
    );
  }

  return (
    <Appear>
      <View className="gap-2 p-4" style={{ backgroundColor: theme.drill }}>
        <Text className="text-lg font-extrabold" style={WHITE}>
          DRILL · {place}
        </Text>
        {state === 'waiting' ? (
          <>
            <Text style={WHITE}>This is a drill. Go to the evacuation point.</Text>
            <Button
              size="lg"
              className="bg-white active:bg-white"
              onPress={() => void reach(drill.id)}
              accessibilityLabel="Reached safe zone"
            >
              <Text className="text-lg font-extrabold" style={{ color: theme.drill }}>
                Reached safe zone
              </Text>
            </Button>
          </>
        ) : state === 'reached' ? (
          <Text style={WHITE}>
            You’re marked as reached. Stay here until your adviser checks you.
          </Text>
        ) : (
          <Text style={WHITE}>Your adviser checked you. Stay here until the drill ends.</Text>
        )}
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
