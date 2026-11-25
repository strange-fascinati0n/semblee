import { Redirect, Stack } from 'expo-router';
import { Screen } from '@/components/screen';
import { Loading } from '@/components/states';
import { RingOverlay } from '@/components/ring-overlay';
import { TourOverlay } from '@/features/tour/tour-overlay';
import { TourProvider } from '@/features/tour/tour-provider';
import { LiveProvider } from '@/lib/live';
import { useMe } from '@/lib/session';

export default function AppLayout() {
  const me = useMe();
  if (me.isError) return <Redirect href="/" />;
  if (!me.data) {
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  }
  if (!me.data.consentAccepted || me.data.mustChangePassword) return <Redirect href="/" />;
  return (
    <LiveProvider me={me.data}>
      <TourProvider>
        <Stack
          screenOptions={{ headerBackButtonDisplayMode: 'minimal', animation: 'slide_from_right' }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>
        <TourOverlay />
        <RingOverlay />
      </TourProvider>
    </LiveProvider>
  );
}
