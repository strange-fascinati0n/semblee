import { useRouter } from 'expo-router';
import { ArrowRight, CircleAlert, Lock, User } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { BrandHeader } from '@/components/brand-header';
import { Callout } from '@/components/callout';
import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { authClient } from '@/lib/auth';
import { refreshMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

export default function SignIn() {
  const router = useRouter();
  const theme = useTheme();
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
    <Screen edges={['top', 'left', 'right', 'bottom']} scroll className="justify-center gap-5 p-6">
      <BrandHeader />
      <View className="gap-1">
        <Text accessibilityRole="header" className="text-3xl font-bold">
          Sign in
        </Text>
        <Text className="text-muted-foreground">
          Use the username and password from your school.
        </Text>
      </View>

      <Card className="gap-4">
        <Field
          label="Username"
          icon={User}
          value={username}
          onChangeText={setUsername}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          returnKeyType="next"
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
          returnKeyType="go"
          onSubmitEditing={() => void submit()}
        />
        {error ? (
          <View className="flex-row items-start gap-2" accessibilityLiveRegion="polite">
            <CircleAlert size={20} color={theme.danger} />
            <Text className="flex-1 font-semibold" style={{ color: theme.danger }}>
              {error}
            </Text>
          </View>
        ) : null}
        <Button
          size="lg"
          iconRight={busy ? undefined : ArrowRight}
          disabled={busy || !username || !password}
          onPress={() => void submit()}
          accessibilityLabel="Sign in"
        >
          <Text>{busy ? 'Signing in…' : 'Sign in'}</Text>
        </Button>
      </Card>

      <Callout icon={Lock} title="Private by design">
        Your school’s data stays within your school.
      </Callout>
    </Screen>
  );
}
