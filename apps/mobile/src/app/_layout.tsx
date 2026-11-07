import '../global.css';
import '@/lib/interop';
import { QueryClientProvider } from '@tanstack/react-query';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { colorScheme } from 'nativewind';
import { useEffect, type ReactNode } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Toaster } from 'sonner-native';
import { NetworkProvider } from '@/components/network';
import { ErrorState } from '@/components/states';
import { queryClient } from '@/lib/query';
import { ThemeContext, useResolvedTheme, useThemeChoice } from '@/lib/theme';

void SplashScreen.preventAutoHideAsync();

export function ErrorBoundary({ retry }: { error: Error; retry: () => Promise<void> }) {
  return <ErrorState onRetry={() => void retry()} />;
}

function Themed({ children }: { children: ReactNode }) {
  const theme = useResolvedTheme();
  const choice = useThemeChoice();
  // NativeWind passes this to Android as a fixed setting, so a resolved light or dark here
  // would stop the app following the system until it restarts.
  useEffect(() => {
    colorScheme.set(choice);
  }, [choice]);
  return (
    <ThemeContext.Provider value={theme}>
      <ThemeProvider value={theme.dark ? DarkTheme : DefaultTheme}>
        <StatusBar style={theme.dark ? 'light' : 'dark'} />
        {children}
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
