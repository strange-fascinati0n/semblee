import { useEffect, useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { Text } from '@/components/ui/text';
import { FAST, SOFT_SPRING } from '@/lib/motion';
import { useTheme } from '@/lib/theme';

type Props = { open: boolean; onClose: () => void; title?: string; children: ReactNode };

/** Dragging the handle down this far, or flinging it, closes the sheet. */
const CLOSE_DISTANCE = 80;
const CLOSE_VELOCITY = 800;

/**
 * Slide-up sheet. Android back closes it, because Modal routes back to onRequestClose.
 * The backdrop fades, the panel springs up, and the handle/title area can be dragged down.
 * The drag lives only on that header, so it never fights the ScrollView below it.
 */
export function Sheet({ open, onClose, title, children }: Props) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [visible, setVisible] = useState(open);
  const y = useSharedValue(height);
  const backdrop = useSharedValue(0);

  // While it slides away, keep showing what it showed, not the parent's cleared state.
  const [shown, setShown] = useState({ title, children });
  if (open && (shown.title !== title || shown.children !== children)) {
    setShown({ title, children });
  }
  if (open && !visible) setVisible(true);

  useEffect(() => {
    if (open) {
      y.set(height);
      y.set(withSpring(0, SOFT_SPRING));
      backdrop.set(withTiming(1, FAST));
    } else {
      backdrop.set(withTiming(0, FAST));
      y.set(
        withTiming(height, FAST, (finished) => {
          if (finished) scheduleOnRN(setVisible, false);
        }),
      );
    }
  }, [open, height, y, backdrop]);

  const drag = Gesture.Pan()
    .activeOffsetY(8)
    .onUpdate((event) => {
      y.set(Math.max(0, event.translationY));
    })
    .onEnd((event) => {
      if (event.translationY > CLOSE_DISTANCE || event.velocityY > CLOSE_VELOCITY) {
        scheduleOnRN(onClose);
      } else {
        y.set(withSpring(0, SOFT_SPRING));
      }
    });

  const panel = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  const fade = useAnimatedStyle(() => ({ opacity: backdrop.value }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* Android modals sit outside the app's gesture root, so drags need their own. */}
      <GestureHandlerRootView className="flex-1">
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, fade]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityLabel="Close"
            accessibilityRole="button"
          />
        </Animated.View>
        <KeyboardAvoidingView
          behavior="padding"
          className="flex-1 justify-end"
          pointerEvents="box-none"
        >
          <Animated.View style={[styles.panel, panel]}>
            <View
              className="shrink rounded-t-[20px] bg-card"
              style={{ paddingBottom: Math.max(insets.bottom, 12) }}
            >
              <GestureDetector gesture={drag}>
                <View className="gap-2 px-4 pb-1 pt-2">
                  <View
                    className="self-center rounded-full"
                    style={{ width: 36, height: 5, backgroundColor: theme.border }}
                  />
                  {shown.title ? <Text className="text-lg font-bold">{shown.title}</Text> : null}
                </View>
              </GestureDetector>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerClassName="gap-3 p-4 pt-2"
              >
                {shown.children}
              </ScrollView>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.5)' },
  panel: { maxHeight: '85%' },
});
