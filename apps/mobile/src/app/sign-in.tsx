import { useRouter } from 'expo-router';
import { CircleAlert, Lock, Target, User } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/components/field';
import { Screen } from '@/components/screen';
import { Button } from '@/components/ui/button';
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
    <Screen edges={['top', 'left', 'right', 'bottom']} scroll className="justify-center gap-6 p-6">
      <View className="items-center gap-3">
        {/* Concentric rings, like the app icon, in the brand color. */}
        <View
          className="h-20 w-20 items-center justify-center rounded-3xl bg-primary"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          <Target size={44} color={theme.onPrimary} strokeWidth={2.25} />
        </View>
        <View className="items-center gap-1">
          <Text
            accessibilityRole="header"
            className="text-4xl font-extrabold tracking-widest"
            style={{ color: theme.accent }}
          >
            SEMBLEE
          </Text>
          <Text className="text-center text-muted-foreground">
            School emergency alerts. Sign in to get them.
          </Text>
        </View>
      </View>

      <View className="gap-4 rounded-2xl bg-card p-5">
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
          disabled={busy || !username || !password}
          onPress={() => void submit()}
          accessibilityLabel="Sign in"
        >
          <Text>{busy ? 'Signing in…' : 'Sign in'}</Text>
        </Button>
      </View>

      <Text className="text-center text-sm text-muted-foreground">
        Your school gives you your username and first password.
      </Text>
    </Screen>
  );
}
