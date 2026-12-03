import { formatPhone, type HotlineItem } from '@semblee/shared';
import { Phone, PhoneCall } from 'lucide-react-native';
import { Linking } from 'react-native';
import { toast } from 'sonner-native';
import { ListRow } from '@/components/list-row';
import { AnimatedPressable } from '@/components/ui/animated-pressable';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

export async function callHotline(hotline: HotlineItem) {
  try {
    await Linking.openURL(`tel:${hotline.number}`);
  } catch {
    toast.error(`Can't open the phone app. The number is ${formatPhone(hotline.number)}.`);
  }
}

/** One call control per hotline: the round button. The row itself isn't pressable. */
export function HotlineRow({ hotline }: { hotline: HotlineItem }) {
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
          onPress={() => void callHotline(hotline)}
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
