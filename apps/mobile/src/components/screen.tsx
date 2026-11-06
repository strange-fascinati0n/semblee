import { createContext, useContext, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  ScrollView,
  View,
  type ScrollViewProps,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { cn } from '@/lib/utils';

/** Inside tabs the tab bar already sits above the navigation bar. */
export const InsideTabs = createContext(false);

type Props = {
  children: ReactNode;
  scroll?: boolean;
  className?: string;
  edges?: Edge[];
  refreshing?: boolean;
  onRefresh?: () => void;
  keyboardShouldPersistTaps?: ScrollViewProps['keyboardShouldPersistTaps'];
};

/** Every screen sits in this: safe areas, navigation bar and keyboard are handled here. */
export function Screen({
  children,
  scroll = false,
  className,
  edges,
  refreshing,
  onRefresh,
}: Props) {
  const insideTabs = useContext(InsideTabs);
  const safeEdges = edges ?? (insideTabs ? ['left', 'right'] : ['left', 'right', 'bottom']);
  return (
    <SafeAreaView edges={safeEdges} className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerClassName={cn('grow gap-3 p-4', className)}
            refreshControl={
              onRefresh ? (
                <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} />
              ) : undefined
            }
          >
            {children}
          </ScrollView>
        ) : (
          <View className={cn('flex-1', className)}>{children}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
