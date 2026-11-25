import { useRouter, type Href } from 'expo-router';
import {
  Flag,
  Inbox,
  Megaphone,
  Phone,
  School,
  Settings,
  Sparkles,
  SquarePen,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { View } from 'react-native';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { MessagesRow } from '@/features/chat/messages-row';
import { Screen } from '@/components/screen';
import { Text } from '@/components/ui/text';
import { useTour } from '@/features/tour/tour-provider';
import { useLive } from '@/lib/live';
import { useMe } from '@/lib/session';
import { useTheme, type Theme } from '@/lib/theme';

type Item = {
  title: string;
  /** A screen to open, or 'tour' for the App tour. */
  href: Href | 'tour';
  icon: LucideIcon;
  color: (theme: Theme) => string;
};
type Section = { title: string; items: Item[] };

const REQUESTS: Item = {
  title: 'Requests',
  href: '/requests',
  icon: Inbox,
  color: (t) => t.brand,
};
const REPORTED: Item = {
  title: 'Reported chats',
  href: '/chat-reports' as Href,
  icon: Flag,
  color: (t) => t.brand,
};
const TEACHERS: Item = {
  title: 'Teachers',
  href: '/teachers',
  icon: Users,
  color: (t) => t.brand,
};
const CLASSES: Item = {
  title: 'Classes',
  href: '/classes',
  icon: School,
  color: (t) => t.brand,
};
const ANNOUNCE: Item = {
  title: 'Announce',
  href: '/announce',
  icon: Megaphone,
  color: (t) => t.brand,
};
const HOTLINES: Item = {
  title: 'Hotlines',
  href: '/directory',
  icon: Phone,
  color: (t) => t.tileGreen,
};
const HOTLINE_EDITOR: Item = {
  title: 'Hotline editor',
  href: '/hotline-editor',
  icon: SquarePen,
  color: (t) => t.brand,
};
const SETTINGS: Item = {
  title: 'Settings',
  href: '/settings',
  icon: Settings,
  color: (t) => t.brand,
};
const PROFILE: Item = { title: 'Profile', href: '/account', icon: User, color: (t) => t.brand };
const TOUR: Item = { title: 'App tour', href: 'tour', icon: Sparkles, color: (t) => t.brand };

const TEACHER: Section[] = [
  { title: 'School', items: [ANNOUNCE, HOTLINES] },
  { title: 'You', items: [PROFILE, TOUR] },
];

const ADMIN: Section[] = [
  { title: 'Manage', items: [REQUESTS, REPORTED, TEACHERS, CLASSES] },
  { title: 'School', items: [ANNOUNCE, HOTLINES, HOTLINE_EDITOR, SETTINGS] },
  { title: 'You', items: [PROFILE, TOUR] },
];

export default function More() {
  const router = useRouter();
  const theme = useTheme();
  const { data: me } = useMe();
  const { live } = useLive();
  const tour = useTour();
  const sections = me?.role === 'admin' ? ADMIN : TEACHER;
  const pending = live?.pendingRequests ?? 0;
  return (
    <Screen scroll title="More">
      <MessagesRow />
      {sections.map((section) => (
        <ListSection key={section.title} title={section.title}>
          {section.items.map((item) => (
            <ListRow
              key={item.title}
              title={item.title}
              icon={item.icon}
              iconColor={item.color(theme)}
              accessibilityLabel={
                item === REQUESTS && pending ? `Requests, ${pending} pending` : undefined
              }
              value={
                item === REQUESTS && pending ? (
                  <View className="min-w-7 items-center rounded-full bg-brand px-2 py-1">
                    <Text className="text-sm font-bold text-brand-foreground">{pending}</Text>
                  </View>
                ) : undefined
              }
              onPress={() => (item.href === 'tour' ? tour.start() : router.push(item.href))}
            />
          ))}
        </ListSection>
      ))}
    </Screen>
  );
}
