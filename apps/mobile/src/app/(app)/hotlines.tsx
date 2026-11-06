import { Stack } from 'expo-router';
import Hotlines from './(tabs)/hotlines';

/** The same directory, reached from More by teachers and admins. */
export default function HotlinesScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Hotlines' }} />
      <Hotlines />
    </>
  );
}
