import { OkResponse } from '@semblee/shared';
import { useQueryClient } from '@tanstack/react-query';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import { useEffect, useState } from 'react';
import { Modal, Vibration, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useLive } from '@/lib/live';
import { clearRingNotification } from '@/lib/notifications';

const SOUND = require('../../assets/sounds/ring.wav');

/** Loud in the app; with the app closed the ring notification is best effort. */
export function RingOverlay() {
  const { live } = useLive();
  const client = useQueryClient();
  const ring = live?.ring ?? null;
  const [dismissed, setDismissed] = useState<string | null>(null);
  const ringing = Boolean(ring) && ring?.id !== dismissed;

  useEffect(() => {
    if (!ringing) return;
    const player = createAudioPlayer(SOUND);
    player.loop = true;
    void setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);
    player.play();
    Vibration.vibrate([0, 600, 300], true);
    return () => {
      // On Android remove() only forgets the player, and a looping sound keeps playing.
      player.pause();
      player.remove();
      player.release();
      Vibration.cancel();
    };
  }, [ringing]);

  if (!ringing || !ring) return null;

  return (
    <Modal visible animationType="fade" statusBarTranslucent onRequestClose={() => undefined}>
      <View className="flex-1 items-center justify-center gap-8 bg-emergency p-6">
        <Text className="text-center text-3xl font-extrabold text-white">
          Your adviser is looking for you
        </Text>
        <Button
          size="lg"
          className="w-full bg-white active:bg-white"
          accessibilityLabel="I hear it"
          onPress={() => {
            setDismissed(ring.id);
            void clearRingNotification(ring.id).catch(() => undefined);
            void api(`/api/ring/${ring.id}/dismiss`, OkResponse, { method: 'POST' })
              .catch(() => undefined)
              .then(() => client.invalidateQueries({ queryKey: ['live'] }));
          }}
        >
          <Text className="text-xl font-extrabold text-emergency">I HEAR IT</Text>
        </Button>
      </View>
    </Modal>
  );
}
