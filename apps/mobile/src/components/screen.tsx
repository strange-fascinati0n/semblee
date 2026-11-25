import { HeaderHeightContext } from 'expo-router/react-navigation';
import {
  createContext,
  useContext,
  useMemo,
  useRef,
  type ComponentRef,
  type ReactNode,
} from 'react';
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  View,
  type ScrollViewProps,
} from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Inside tabs the tab bar already sits above the navigation bar. */
export const InsideTabs = createContext(false);

/**
 * The nearest scrolling screen, so the tour can bring a highlighted control into view: scrolls
 * by `dy` from where the screen is now.
 */
export type ScrollRegistry = { scrollBy: (dy: number) => void };
export const ScrollRegistryContext = createContext<ScrollRegistry | null>(null);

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
  const theme = useTheme();
  const insideTabs = useContext(InsideTabs);
  const headerHeight = useContext(HeaderHeightContext) ?? 0;
  const showTitle = Boolean(title) && insideTabs;
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const registry = useMemo<ScrollRegistry>(
    () => ({
      scrollBy: (dy) => scrollRef.current?.scrollTo({ y: Math.max(0, offset.current + dy) }),
    }),
    [],
  );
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
          <ScrollRegistryContext.Provider value={registry}>
            <ScrollView
              ref={scrollRef}
              scrollEventThrottle={64}
              onScroll={(event) => {
                offset.current = event.nativeEvent.contentOffset.y;
              }}
              keyboardShouldPersistTaps="handled"
              contentContainerClassName={cn('grow gap-3 p-4', className)}
              refreshControl={
                onRefresh ? (
                  <RefreshControl
                    refreshing={Boolean(refreshing)}
                    onRefresh={onRefresh}
                    colors={[theme.brand]}
                    progressBackgroundColor={theme.card}
                    tintColor={theme.brand}
                  />
                ) : undefined
              }
            >
              {showTitle ? <LargeTitle title={title!} subtitle={subtitle} padded={false} /> : null}
              {children}
            </ScrollView>
          </ScrollRegistryContext.Provider>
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
