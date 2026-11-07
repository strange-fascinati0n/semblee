import { can } from '@semblee/shared';
import { Tabs } from 'expo-router';
import {
  Bell,
  Ellipsis,
  Footprints,
  House,
  Map as MapIcon,
  Phone,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { AppState, View, type ColorValue } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AlertBanner } from '@/components/alert-banner';
import { AlertsOffBar, OfflineBar } from '@/components/banners';
import { DrillBanner } from '@/components/drill-banner';
import { InsideTabs } from '@/components/screen';
import { useLive } from '@/lib/live';
import { notificationsAllowed } from '@/lib/notifications';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

const icon = (Icon: LucideIcon) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    return <Icon color={color as string} size={size} />;
  };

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
          screenOptions={{
            headerShown: false,
            tabBarActiveTintColor: theme.text,
            tabBarInactiveTintColor: theme.muted,
            tabBarStyle: { backgroundColor: theme.card, borderTopColor: theme.border },
          }}
        >
          <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: icon(House) }} />
          <Tabs.Screen
            name="alerts"
            options={{ title: 'Alerts', tabBarIcon: icon(Bell), href: isAdmin ? undefined : null }}
          />
          <Tabs.Screen name="map" options={{ title: 'Map', tabBarIcon: icon(MapIcon) }} />
          <Tabs.Screen
            name="my-class"
            options={{
              title: 'My Class',
              tabBarIcon: icon(Users),
              href: isTeacher ? undefined : null,
            }}
          />
          <Tabs.Screen
            name="drills"
            options={{
              title: 'Drills',
              tabBarIcon: icon(Footprints),
              href: isStudent ? null : undefined,
            }}
          />
          <Tabs.Screen
            name="hotlines"
            options={{
              title: 'Hotlines',
              tabBarIcon: icon(Phone),
              href: isStudent ? undefined : null,
            }}
          />
          <Tabs.Screen
            name="profile"
            options={{
              title: 'Profile',
              tabBarIcon: icon(User),
              href: isStudent ? undefined : null,
            }}
          />
          <Tabs.Screen
            name="more"
            options={{
              title: 'More',
              tabBarIcon: icon(Ellipsis),
              href: isStudent ? null : undefined,
              tabBarBadge: live?.pendingRequests ? live.pendingRequests : undefined,
            }}
          />
        </Tabs>
      </InsideTabs.Provider>
    </View>
  );
}
