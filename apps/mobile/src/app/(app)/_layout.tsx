import { Redirect, Stack } from 'expo-router';
import { Screen } from '@/components/screen';
import { Loading } from '@/components/states';
import { NotificationsIntro } from '@/components/notifications-intro';
import { RingOverlay } from '@/components/ring-overlay';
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
      <NotificationsIntro>
        <Stack
          screenOptions={{ headerBackButtonDisplayMode: 'minimal', animation: 'slide_from_right' }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        </Stack>
        <RingOverlay />
      </NotificationsIntro>
    </LiveProvider>
  );
}
