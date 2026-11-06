import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { authClient } from '@/lib/auth';
import { queryClient } from '@/lib/query';

export default function SignIn() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError(null);
    const { error: failure } = await authClient.signIn.username({
      username: username.trim().toLowerCase(),
      password,
    });
    setBusy(false);
    if (failure) {
      if (failure.status === 429 || failure.status === 403) {
        setError(failure.message ?? 'Please try again later.');
      } else if (failure.status === 0 || !failure.status) {
        setError('You’re offline. Check your connection.');
      } else {
        setError('Wrong username or password.');
      }
      return;
    }
    await queryClient.invalidateQueries();
    router.replace('/');
  }

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} scroll className="justify-center gap-4 p-6">
      <View className="gap-1">
        <Text className="text-4xl font-extrabold text-emergency">SEMBLEE</Text>
        <Text className="text-muted-foreground">Sign in to get alerts</Text>
      </View>
      <View className="gap-2">
        <Text className="font-semibold">Username</Text>
        <Input
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          className="h-12"
          accessibilityLabel="Username"
        />
      </View>
      <View className="gap-2">
        <Text className="font-semibold">Password</Text>
        <Input
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="password"
          className="h-12"
          accessibilityLabel="Password"
          onSubmitEditing={() => void submit()}
        />
      </View>
      {error ? <Text className="font-semibold text-destructive">{error}</Text> : null}
      <Button
        disabled={busy || !username || !password}
        onPress={() => void submit()}
        accessibilityLabel="Sign in"
      >
        <Text>{busy ? 'Signing in…' : 'Sign in'}</Text>
      </Button>
    </Screen>
  );
}
