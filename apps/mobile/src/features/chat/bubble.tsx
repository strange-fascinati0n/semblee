import { formatTime, type MessageItem } from '@semblee/shared';
import { Megaphone } from 'lucide-react-native';
import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** One message. Mine sits right on the primary color; others left on a card, named in groups. */
export function Bubble({ message, showName }: { message: MessageItem; showName: boolean }) {
  const theme = useTheme();
  const mine = message.mine;
  return (
    <View className={cn('max-w-[85%] gap-1', mine ? 'self-end' : 'self-start')}>
      {showName && !mine ? (
        <Text className="px-1 text-xs font-semibold text-muted-foreground">
          {message.senderName}
        </Text>
      ) : null}
      <View
        className={cn('gap-2 rounded-2xl px-4 py-2', mine ? 'bg-primary' : 'bg-card')}
        accessible
        accessibilityLabel={`${mine ? 'You' : message.senderName}: ${
          message.quote ? `replying to the announcement "${message.quote.text}". ` : ''
        }${message.text}. ${formatTime(message.createdAt)}`}
      >
        {message.quote ? (
          <View
            className="gap-0.5 border-l-4 pl-2"
            style={{ borderColor: mine ? theme.onPrimary : theme.muted }}
          >
            <View className="flex-row items-center gap-1">
              <Megaphone size={12} color={mine ? theme.onPrimary : theme.muted} />
              <Text
                className={cn(
                  'text-xs font-semibold',
                  mine ? 'text-primary-foreground' : 'text-muted-foreground',
                )}
              >
                Announcement{message.quote.className ? ` · ${message.quote.className}` : ''}
              </Text>
            </View>
            <Text
              className={cn('text-sm', mine ? 'text-primary-foreground' : 'text-muted-foreground')}
            >
              {message.quote.text}
            </Text>
          </View>
        ) : null}
        <Text className={mine ? 'text-primary-foreground' : undefined}>{message.text}</Text>
      </View>
      <Text className={cn('px-1 text-xs text-muted-foreground', mine && 'text-right')}>
        {formatTime(message.createdAt)}
      </Text>
    </View>
  );
}
