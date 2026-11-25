import '../global.css';
import '@/lib/interop';
import { QueryClientProvider } from '@tanstack/react-query';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colorScheme, vars } from 'nativewind';
import { useEffect, useMemo, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Toaster } from 'sonner-native';
import { NetworkProvider } from '@/components/network';
import { ErrorState } from '@/components/states';
import { queryClient } from '@/lib/query';
import { cssVars, ThemeContext, useResolvedTheme, useThemeChoice } from '@/lib/theme';

void SplashScreen.preventAutoHideAsync();

export function ErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  return <ErrorState onRetry={() => void retry()} />;
}

function Themed({ children }: { children: ReactNode }) {
  const theme = useResolvedTheme();
  const choice = useThemeChoice();
  // Native widgets (keyboard, navigation bar) follow Android's own night mode. NativeWind passes
  // this to Android as a fixed setting, so 'system' must stay 'system' to keep following the phone.
  useEffect(() => {
    colorScheme.set(choice);
  }, [choice]);
  // NativeWind classes would otherwise wait for Android to apply that setting and report back,
  // which takes seconds: set their variables from the same theme in the same render.
  const variables = useMemo(() => vars(cssVars[theme.dark ? 'dark' : 'light']), [theme.dark]);
  const navigationTheme = useMemo(() => {
    const base = theme.dark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: theme.brand,
        background: theme.background,
        card: theme.card,
        text: theme.text,
        border: theme.border,
      },
    };
  }, [theme]);
  return (
    <ThemeContext.Provider value={theme}>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        <View style={[{ flex: 1 }, variables]}>{children}</View>
        <Toaster theme={theme.dark ? 'dark' : 'light'} position="top-center" />
      </ThemeProvider>
    </ThemeContext.Provider>
  );
}

export default function RootLayout() {
  useEffect(() => {
    void ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP);
    void SplashScreen.hideAsync();
  }, []);

  return (
    <GestureHandlerRootView className="flex-1">
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <NetworkProvider>
            <Themed>
              <Stack screenOptions={{ headerShown: false }} />
            </Themed>
          </NetworkProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
