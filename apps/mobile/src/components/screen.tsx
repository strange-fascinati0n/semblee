import { HeaderHeightContext } from 'expo-router/react-navigation';
import { createContext, useContext, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  View,
  type ScrollViewProps,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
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
  /** Large title, drawn on tab screens only: stack screens keep their native header. */
  title?: string;
  subtitle?: string;
};

function LargeTitle({
  title,
  subtitle,
  padded,
}: {
  title: string;
  subtitle?: string;
  padded: boolean;
}) {
  return (
    <View className={cn('gap-0.5', padded && 'px-4 pt-4')}>
      <Text accessibilityRole="header" className="text-3xl font-bold">
        {title}
      </Text>
      {subtitle ? <Text className="text-muted-foreground">{subtitle}</Text> : null}
    </View>
  );
}

/** Every screen sits in this: safe areas, navigation bar and keyboard are handled here. */
export function Screen({
  children,
  scroll = false,
  className,
  edges,
  refreshing,
  onRefresh,
  title,
  subtitle,
}: Props) {
  const insideTabs = useContext(InsideTabs);
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const showTitle = Boolean(title) && insideTabs;
  const safeEdges = edges ?? (insideTabs ? ['left', 'right'] : ['left', 'right', 'bottom']);
  return (
    <SafeAreaView edges={safeEdges} className="flex-1 bg-background">
      {/* Android is edge-to-edge, so the window no longer resizes for the keyboard: pad here.
          The view measures itself from below the native header, so the offset adds it back. */}
      <KeyboardAvoidingView
        className="flex-1"
        behavior="padding"
        keyboardVerticalOffset={headerHeight}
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
            {showTitle ? <LargeTitle title={title!} subtitle={subtitle} padded={false} /> : null}
            {children}
          </ScrollView>
        ) : (
          <View className={cn('flex-1', className)}>
            {showTitle ? <LargeTitle title={title!} subtitle={subtitle} padded /> : null}
            {children}
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
