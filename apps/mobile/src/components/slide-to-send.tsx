import { useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Text } from '@/components/ui/text';
import { haptic } from '@/lib/motion';

const KNOB = 56;

/** A deliberate drag, so an alert can't go out from a stray tap. */
export function SlideToSend({ onSend, disabled }: { onSend: () => void; disabled?: boolean }) {
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  const max = Math.max(1, width - KNOB - 8);

  const pan = Gesture.Pan()
    .enabled(!disabled)
    .onUpdate((event) => {
      x.value = Math.min(max, Math.max(0, event.translationX));
    })
    .onEnd(() => {
      if (x.value >= max * 0.9) {
        scheduleOnRN(haptic.impact);
        scheduleOnRN(onSend);
      }
      x.value = withTiming(0);
    });

  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      className="h-16 justify-center rounded-full bg-emergency p-1"
      accessibilityLabel="Slide to send"
    >
      <Text className="absolute w-full text-center font-extrabold text-white">Slide to send →</Text>
      <GestureDetector gesture={pan}>
        <Animated.View
          style={[{ width: KNOB, height: KNOB, borderRadius: KNOB / 2 }, knob]}
          className="bg-white"
        />
      </GestureDetector>
    </View>
  );
}
