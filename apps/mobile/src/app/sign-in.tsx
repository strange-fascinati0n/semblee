import { useRouter } from 'expo-router';
import { Lock, User } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { authClient } from '@/lib/auth';
import { refreshMe } from '@/lib/session';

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
    await refreshMe();
    router.replace('/');
  }

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']} scroll className="justify-center gap-4 p-6">
      <View className="gap-1">
        <Text className="text-4xl font-extrabold text-emergency">SEMBLEE</Text>
        <Text className="text-muted-foreground">Sign in to get alerts</Text>
      </View>
      <Field
        label="Username"
        icon={User}
        value={username}
        onChangeText={setUsername}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="username"
      />
      <Field
        label="Password"
        icon={Lock}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="password"
        onSubmitEditing={() => void submit()}
      />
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
