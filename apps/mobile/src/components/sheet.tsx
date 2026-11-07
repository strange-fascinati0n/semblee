import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';

type Props = { open: boolean; onClose: () => void; title?: string; children: ReactNode };

/** Slide-up sheet. Android back closes it, because Modal routes back to onRequestClose. */
export function Sheet({ open, onClose, title, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      {/* Android modals sit outside the app's gesture root, so drags need their own. */}
      <GestureHandlerRootView className="flex-1">
        <KeyboardAvoidingView behavior="padding" className="flex-1 justify-end">
          <Pressable
            className="flex-1 bg-black/50"
            onPress={onClose}
            accessibilityLabel="Close"
            accessibilityRole="button"
          />
          <View
            className="max-h-[85%] rounded-t-2xl bg-card"
            style={{ paddingBottom: Math.max(insets.bottom, 12) }}
          >
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-3 p-4">
              {title ? <Text className="text-lg font-bold">{title}</Text> : null}
              {children}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </GestureHandlerRootView>
    </Modal>
  );
}
