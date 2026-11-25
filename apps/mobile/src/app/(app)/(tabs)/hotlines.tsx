import { formatPhone, HotlineListResponse, type HotlineItem } from '@semblee/shared';
import { useRouter } from 'expo-router';
import { Phone, PhoneCall, Plus } from 'lucide-react-native';
import { Linking } from 'react-native';
import { toast } from 'sonner-native';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Screen } from '@/components/screen';
import { Empty, ErrorState, Loading } from '@/components/states';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useApi } from '@/lib/hooks';
import { useMe } from '@/lib/session';
import { useTheme } from '@/lib/theme';

async function call(hotline: HotlineItem) {
  try {
    await Linking.openURL(`tel:${hotline.number}`);
  } catch {
    toast.error(`Can't open the phone app. The number is ${formatPhone(hotline.number)}.`);
  }
}

/** One call control per hotline: the round button. The row itself isn't pressable. */
function HotlineRow({ hotline }: { hotline: HotlineItem }) {
  const theme = useTheme();
  return (
    <ListRow
      title={hotline.name}
      titleClassName="text-lg font-bold"
      icon={Phone}
      iconColor={theme.tileGreen}
      right={
        <AnimatedPressable
          accessibilityRole="button"
          accessibilityLabel={`Call ${hotline.name}`}
          onPress={() => void call(hotline)}
          className="h-12 w-12 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.green }}
        >
          <PhoneCall size={22} color={theme.onColor} />
        </AnimatedPressable>
      }
    >
      <Text className="text-lg">{formatPhone(hotline.number)}</Text>
      {hotline.description ? (
        <Text className="text-muted-foreground">{hotline.description}</Text>
      ) : null}
    </ListRow>
  );
}

export default function Hotlines() {
  const router = useRouter();
  const { data: me } = useMe();
  const list = useApi(['hotlines'], '/api/hotlines', HotlineListResponse);

  if (list.isPending) {
    return (
      <Screen title="Hotlines">
        <Loading />
      </Screen>
    );
  }
  if (!list.data) {
    return (
      <Screen title="Hotlines">
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      </Screen>
    );
  }
  if (list.data.hotlines.length === 0) {
    const isAdmin = me?.role === 'admin';
    return (
      <Screen title="Hotlines">
        <Empty
          title="No hotlines yet."
          icon={Phone}
          hint={
            isAdmin
              ? "Add the school's emergency numbers."
              : "Your school hasn't added hotlines yet."
          }
        >
          {isAdmin ? (
            <Button icon={Plus} onPress={() => router.push('/hotline-editor')}>
              <Text>Add hotline</Text>
            </Button>
          ) : null}
        </Empty>
      </Screen>
    );
  }
  return (
    <Screen
      scroll
      title="Hotlines"
      refreshing={list.isRefetching}
      onRefresh={() => void list.refetch()}
    >
      <ListSection>
        {list.data.hotlines.map((hotline) => (
          <HotlineRow key={hotline.id} hotline={hotline} />
        ))}
      </ListSection>
    </Screen>
  );
}
