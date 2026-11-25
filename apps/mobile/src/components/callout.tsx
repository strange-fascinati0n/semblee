import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';

type Tone = 'info' | 'brand' | 'success';

/** A tinted box with an icon, a bold title and a line or two. `info` is the only tone for drills. */
export function Callout({
  tone = 'info',
  icon: Icon,
  title,
  children,
}: {
  tone?: Tone;
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  const theme = useTheme();
  const look = {
    info: { background: theme.infoTint, icon: theme.infoIcon, title: theme.text },
    brand: { background: theme.brandTint, icon: theme.brand, title: theme.brand },
    success: { background: theme.safeTint, icon: theme.safeText, title: theme.safeText },
  }[tone];
  return (
    <View
      className="flex-row gap-3 rounded-control p-4"
      style={{ backgroundColor: look.background }}
    >
      <Icon size={20} color={look.icon} />
      <View className="flex-1 gap-1">
        <Text className="font-bold" style={{ color: look.title }}>
          {title}
        </Text>
        {typeof children === 'string' ? <Text>{children}</Text> : children}
      </View>
    </View>
  );
}
