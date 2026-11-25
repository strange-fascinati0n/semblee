import { useRouter, type Href } from 'expo-router';
import { MessageCircle } from 'lucide-react-native';
import { View } from 'react-native';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Text } from '@/components/ui/text';
import { useLive } from '@/lib/live';
import { useTheme } from '@/lib/theme';

/** Staff open Messages from More and Home; the pill is the unread count. */
export function MessagesRow() {
  const router = useRouter();
  const theme = useTheme();
  const { live } = useLive();
  const unread = live?.unreadMessages ?? 0;
  return (
    <ListSection>
      <ListRow
        title="Messages"
        icon={MessageCircle}
        iconColor={theme.tilePurple}
        accessibilityLabel={unread ? `Messages, ${unread} unread` : 'Messages'}
        value={
          unread ? (
            <View className="min-w-7 items-center rounded-full bg-primary px-2 py-1">
              <Text className="text-sm font-bold text-primary-foreground">{unread}</Text>
            </View>
          ) : undefined
        }
        onPress={() => router.push('/inbox' as Href)}
      />
    </ListSection>
  );
}
