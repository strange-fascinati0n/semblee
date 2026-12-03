import { can, type TabName } from '@semblee/shared';
import { Tabs } from 'expo-router';
import { PlatformPressable } from 'expo-router/react-navigation';
import {
  Bell,
  Ellipsis,
  Footprints,
  House,
  Map as MapIcon,
  MessageCircle,
  Phone,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState, type ComponentProps, type ReactNode } from 'react';
import { AppState, View, type ColorValue } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
} from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertBanner } from '@/components/alert-banner';
import { AlertsOffBar, OfflineBar } from '@/components/banners';
import { DrillBanner } from '@/components/drill-banner';
import { InsideTabs } from '@/components/screen';
import { TourTarget } from '@/features/tour/tour-target';
import { useLive } from '@/lib/live';
import { haptic, PRESS_SPRING } from '@/lib/motion';
import { notificationsAllowed } from '@/lib/notifications';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

/** The focused icon springs 1 → 1.15 → 1 once; with animations off it just appears. */
function TabIcon({
  Icon,
  color,
  size,
  focused,
}: {
  Icon: LucideIcon;
  color: ColorValue;
  size: number;
  focused: boolean;
}) {
  const scale = useSharedValue(1);
  useEffect(() => {
    if (focused)
      scale.set(withSequence(withSpring(1.15, PRESS_SPRING), withSpring(1, PRESS_SPRING)));
  }, [focused, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Animated.View style={style}>
      <Icon color={color as string} size={size} />
    </Animated.View>
  );
}

const icon = (Icon: LucideIcon) =>
  function TabBarIcon(props: { color: ColorValue; size: number; focused: boolean }) {
    return <TabIcon Icon={Icon} {...props} />;
  };

/** The real tab button, wrapped so the tour can find and highlight it. */
const buttons = new Map<TabName, (props: ComponentProps<typeof PlatformPressable>) => ReactNode>();
function tourButton(name: TabName) {
  let button = buttons.get(name);
  if (!button) {
    button = function TabButton(props) {
      return (
        <TourTarget id={`tab.${name}`} style={{ flex: 1 }}>
          <PlatformPressable {...props} />
        </TourTarget>
      );
    };
    buttons.set(name, button);
  }
  return button;
}

/** Hidden tabs keep `href: null`; visible ones get the tour wrapper (the two can't mix). */
const show = (name: TabName, visible: boolean) =>
  visible ? { tabBarButton: tourButton(name) } : { href: null };

export const unstable_settings = { initialRouteName: 'home' };

export default function TabsLayout() {
  const theme = useTheme();
  const { data: me } = useMe();
  const { live } = useLive();
  const [allowed, setAllowed] = useState(true);

  useEffect(() => {
    const check = () => void notificationsAllowed().then(setAllowed);
    check();
    const subscription = AppState.addEventListener('change', check);
    return () => subscription.remove();
  }, []);

  const role = me?.role ?? 'student';
  const isAdmin = can(me ? { id: me.id, role } : null, 'alert.manage');
  const isTeacher = role === 'teacher';
  const isStudent = role === 'student';

  return (
    <View className="flex-1 bg-background">
      <SafeAreaView edges={['top', 'left', 'right']}>
        {allowed ? null : <AlertsOffBar />}
        <OfflineBar updatedAt={live?.serverTime} />
        <AlertBanner />
        <DrillBanner />
      </SafeAreaView>
      <InsideTabs.Provider value>
        <Tabs
          screenListeners={({ navigation }) => ({
            tabPress: () => {
              if (!navigation.isFocused()) haptic.selection();
            },
          })}
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: theme.brand,
            tabBarInactiveTintColor: theme.muted,
            tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.border },
          }}
        >
          <Tabs.Screen
            name="home"
            options={{ title: 'Home', tabBarIcon: icon(House), ...show('home', true) }}
          />
          <Tabs.Screen
            name="alerts"
            options={{ title: 'Alerts', tabBarIcon: icon(Bell), ...show('alerts', isAdmin) }}
          />
          <Tabs.Screen
            name="map"
            options={{ title: 'Map', tabBarIcon: icon(MapIcon), ...show('map', true) }}
          />
          <Tabs.Screen
            name="my-class"
            options={{
              title: 'My Class',
              tabBarIcon: icon(Users),
              ...show('my-class', isTeacher),
            }}
          />
          <Tabs.Screen
            name="drills"
            options={{
              title: 'Drills',
              tabBarIcon: icon(Footprints),
              // Drills are always blue, never the brand red.
              tabBarActiveTintColor: theme.drillLine,
              ...show('drills', !isStudent),
            }}
          />
          <Tabs.Screen
            name="hotlines"
            options={{
              title: 'Hotlines',
              tabBarIcon: icon(Phone),
              ...show('hotlines', isStudent),
            }}
          />
          <Tabs.Screen
            name="messages"
            options={{
              title: 'Messages',
              tabBarIcon: icon(MessageCircle),
              ...show('messages', isStudent),
              tabBarBadge: live?.unreadMessages ? live.unreadMessages : undefined,
            }}
          />
          <Tabs.Screen
            name="profile"
            options={{
              title: 'Profile',
              tabBarIcon: icon(User),
              ...show('profile', isStudent),
            }}
          />
          <Tabs.Screen
            name="more"
            options={{
              title: 'More',
              tabBarIcon: icon(Ellipsis),
              ...show('more', !isStudent),
              // Staff read messages from More, so its badge counts both.
              tabBarBadge:
                (live?.pendingRequests ?? 0) +
                  (live?.unreadMessages ?? 0) +
                  (live?.pendingHazards ?? 0) || undefined,
            }}
          />
        </Tabs>
      </InsideTabs.Provider>
    </View>
  );
}
