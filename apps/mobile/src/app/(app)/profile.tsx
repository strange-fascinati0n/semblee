import { Stack } from 'expo-router';
import { Screen } from '@/components/screen';
import { ProfileBody } from '@/features/profile/profile-body';

export default function ProfileScreen() {
  return (
    <Screen scroll>
      <Stack.Screen options={{ title: 'Profile' }} />
      <ProfileBody />
    </Screen>
  );
}
