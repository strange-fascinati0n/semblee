import {
  PIN_LABELS,
  ROOM_COLORS,
  ROOM_TYPE_LABELS,
  type Level,
  type PinKind,
} from '@semblee/shared';
import { View } from 'react-native';
import { Sheet } from '@/components/sheet';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/lib/theme';
import { PIN_LEGEND } from './floor-canvas';

/** Lists the room types actually used on this level. */
export function LegendSheet({
  open,
  onClose,
  level,
}: {
  open: boolean;
  onClose: () => void;
  level: Level | undefined;
}) {
  const types = [...new Set(level?.rooms.map((room) => room.type) ?? [])];
  const theme = useTheme();
  const parts = [
    { key: 'walls', label: 'Wall', used: Boolean(level?.walls.length), dashed: false },
    { key: 'windows', label: 'Window', used: Boolean(level?.windows.length), dashed: true },
  ];
  return (
    <Sheet open={open} onClose={onClose} title="Legend">
      {(Object.keys(PIN_LABELS) as PinKind[]).map((kind) => (
        <View key={kind} className="flex-row items-center gap-3">
          <View
            className="h-8 w-8 items-center justify-center rounded-full"
            style={{ backgroundColor: PIN_LEGEND[kind].color }}
          >
            <Text
              className="font-extrabold"
              style={{ color: kind === 'assembly' ? '#1F1600' : '#FFFFFF' }}
            >
              {PIN_LEGEND[kind].letter}
            </Text>
          </View>
          <Text>{PIN_LABELS[kind]}</Text>
        </View>
      ))}
      <View className="flex-row items-center gap-3">
        <View
          className="h-8 w-8 items-center justify-center rounded-full border-2 border-dashed"
          style={{ borderColor: PIN_LEGEND.pending.color }}
        >
          <Text className="font-extrabold" style={{ color: PIN_LEGEND.pending.color }}>
            ?
          </Text>
        </View>
        <Text>Pending request</Text>
      </View>
      {parts
        .filter((part) => part.used)
        .map((part) => (
          <View key={part.key} className="flex-row items-center gap-3">
            <View
              className="h-0 w-8"
              style={{
                borderTopWidth: 3,
                borderColor: part.dashed ? theme.muted : theme.text,
                borderStyle: part.dashed ? 'dashed' : 'solid',
              }}
            />
            <Text>{part.label}</Text>
          </View>
        ))}
      {level?.elevators.length ? (
        <View className="flex-row items-center gap-3">
          <View className="h-8 w-8 items-center justify-center border border-foreground">
            <Text className="font-bold">✕</Text>
          </View>
          <Text>Elevator. Not used in routes.</Text>
        </View>
      ) : null}
      {types.map((type) => (
        <View key={type} className="flex-row items-center gap-3">
          <View className="h-8 w-8 rounded" style={{ backgroundColor: ROOM_COLORS[type] }} />
          <Text>{ROOM_TYPE_LABELS[type]}</Text>
        </View>
      ))}
    </Sheet>
  );
}
