import { MaybeContactResponse, OkResponse, formatPhone } from '@semblee/shared';
import { useRouter } from 'expo-router';
import {
  BellOff,
  BellRing,
  Info,
  KeyRound,
  LogOut,
  Megaphone,
  Moon,
  Palette,
  Phone,
  Save,
  Smartphone,
  Sparkles,
  Sun,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import {
  ContactFields,
  contactValid,
  EMPTY_CONTACT,
  type ContactForm,
} from '@/features/profile/contact-fields';
import { useOptionalTour } from '@/features/tour/tour-provider';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { haptic } from '@/lib/motion';
import { notificationsAllowed, openNotificationSettings } from '@/lib/notifications';
import { signOut, useMe } from '@/lib/session';
import { chooseTheme, loadThemeChoice, useTheme, type ThemeChoice } from '@/lib/theme';

const THEMES: { value: ThemeChoice; label: string; hint: string; icon: LucideIcon }[] = [
  { value: 'system', label: 'System', hint: 'Follows your phone', icon: Smartphone },
  { value: 'light', label: 'Light', hint: 'Always light', icon: Sun },
  { value: 'dark', label: 'Dark', hint: 'Always dark', icon: Moon },
];

export function ProfileBody() {
  const router = useRouter();
  const { data: me } = useMe();
  const colors = useTheme();
  // Profile also opens from More for staff, where More has its own App tour row.
  const tour = useOptionalTour();
  const contact = useApi(['contact'], '/api/me/contact', MaybeContactResponse);
  const [theme, setTheme] = useState<ThemeChoice>('system');
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<ContactForm>(EMPTY_CONTACT);

  useEffect(() => {
    void loadThemeChoice().then(setTheme);
    void notificationsAllowed().then(setAllowed);
  }, []);

  const saved = contact.data?.contact;
  const save = useSend(() => api('/api/me/contact', OkResponse, { method: 'PUT', body: form }), {
    success: 'Saved',
    onDone: () => setEditing(false),
  });
  const valid = contactValid(form);

  return (
    <>
      <View className="gap-0.5">
        <Text className="text-xl font-bold">{me?.displayName}</Text>
        <Text className="text-muted-foreground">{me?.username}</Text>
      </View>

      <ListSection title="Safety">
        <ListRow
          icon={allowed ? BellRing : BellOff}
          iconColor={allowed ? colors.tileGreen : colors.tileGray}
          title={allowed ? 'Alerts are on' : 'Alerts are off'}
          subtitle={allowed ? undefined : 'Tap to open notification settings'}
          onPress={allowed ? undefined : () => void openNotificationSettings()}
        />
        <ListRow
          icon={Phone}
          iconColor={colors.tileGreen}
          title="Emergency contact"
          subtitle={
            saved
              ? `${saved.contactName} · ${formatPhone(saved.contactPhone)}`
              : 'Add someone to call for you'
          }
          onPress={() => {
            setForm(saved ? { ...saved, medicalNotes: saved.medicalNotes ?? '' } : EMPTY_CONTACT);
            setEditing(true);
          }}
        />
      </ListSection>

      <ListSection title="Account">
        <ListRow
          icon={Megaphone}
          title="Announcements"
          onPress={() => router.push('/announcements')}
        />
        <ListRow icon={KeyRound} title="Change password" onPress={() => router.push('/password')} />
      </ListSection>

      <View className="gap-2" accessibilityRole="radiogroup">
        <View className="flex-row items-center gap-2 px-1 pt-2">
          <Palette size={16} color={colors.muted} />
          <Text
            accessibilityRole="header"
            className="flex-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground"
          >
            Appearance
          </Text>
        </View>
        {THEMES.map((option) => (
          <Card
            key={option.value}
            selected={theme === option.value}
            accessibilityRole="radio"
            accessibilityLabel={`${option.label}, ${option.hint}`}
            className="flex-row flex-wrap items-center"
            onPress={() => {
              if (theme !== option.value) haptic.selection();
              setTheme(option.value);
              chooseTheme(option.value);
            }}
          >
            <option.icon size={22} color={theme === option.value ? colors.brand : colors.text} />
            <View className="min-w-32 flex-1">
              <Text className="font-semibold">{option.label}</Text>
              <Text className="text-sm text-muted-foreground">{option.hint}</Text>
            </View>
          </Card>
        ))}
      </View>

      {me?.role === 'student' && tour ? (
        <ListSection title="Help">
          <ListRow icon={Sparkles} title="App tour" onPress={tour.start} />
        </ListSection>
      ) : null}

      <ListSection title="About SEMBLEE" icon={Info} inset>
        <Text className="text-sm text-muted-foreground">
          Alerts usually arrive within seconds, but delivery isn’t guaranteed. Battery saver,
          phone-maker restrictions, Do Not Disturb and silent mode can delay or mute them. SEMBLEE
          doesn’t take over your screen.
        </Text>
      </ListSection>

      <Button
        variant="outline"
        icon={LogOut}
        iconColor={colors.danger}
        onPress={() => void signOut().then(() => router.replace('/sign-in'))}
      >
        <Text style={{ color: colors.danger }}>Sign out</Text>
      </Button>

      <Sheet open={editing} onClose={() => setEditing(false)} title="Emergency contact">
        <Text className="text-sm text-muted-foreground">
          Only you can see this, plus the health office during an active alert.
        </Text>
        <ContactFields form={form} setForm={setForm} />
        <Button
          icon={Save}
          disabled={!valid || save.isPending}
          onPress={() => save.mutate(undefined)}
        >
          <Text>Save</Text>
        </Button>
      </Sheet>
    </>
  );
}
