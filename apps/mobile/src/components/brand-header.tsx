import { Image } from 'expo-image';
import { ShieldCheck } from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

const ICON = require('../../assets/images/icon.png');

/** App icon, SEMBLEE and the school, with a shield: onboarding and sign-in. */
export function BrandHeader({ school }: { school?: string }) {
  const theme = useTheme();
  return (
    <View className="flex-row items-center gap-3">
      <Image source={ICON} style={{ width: 28, height: 28, borderRadius: 8 }} accessible={false} />
      <View className="flex-1">
        <Text accessibilityRole="header" className="text-lg font-extrabold">
          SEMBLEE
        </Text>
        {school ? <Text className="text-sm text-muted-foreground">{school}</Text> : null}
      </View>
      <ShieldCheck size={24} color={theme.brand} />
    </View>
  );
}
