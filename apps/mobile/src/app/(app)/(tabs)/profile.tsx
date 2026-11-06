import { useRouter } from 'expo-router';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { signOut, useMe } from '@/lib/session';

export default function Profile() {
  const router = useRouter();
  const { data: me } = useMe();
  return (
    <Screen scroll>
      <Text className="text-xl font-bold">{me?.displayName}</Text>
      <Text className="text-muted-foreground">{me?.username}</Text>
      <Button
        variant="outline"
        onPress={() => void signOut().then(() => router.replace('/sign-in'))}
      >
        <Text>Sign out</Text>
      </Button>
    </Screen>
  );
}
