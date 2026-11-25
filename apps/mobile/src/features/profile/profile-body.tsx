import {
  EmergencyContactInput,
  MaybeContactResponse,
  OkResponse,
  formatPhone,
} from '@semblee/shared';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  BellOff,
  BellRing,
  Info,
  KeyRound,
  LogOut,
  Megaphone,
  Palette,
  Phone,
  Save,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Field } from '@/components/field';
import { FilterRow } from '@/components/filter-row';
import { ListRow } from '@/components/list-row';
import { ListSection } from '@/components/list-section';
import { Sheet } from '@/components/sheet';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { api } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { notificationsAllowed, openNotificationSettings } from '@/lib/notifications';
import { signOut, useMe } from '@/lib/session';
import { loadThemeChoice, saveThemeChoice, useTheme, type ThemeChoice } from '@/lib/theme';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

type Contact = {
  contactName: string;
  contactPhone: string;
  relationship: string;
  medicalNotes: string;
};
const EMPTY: Contact = { contactName: '', contactPhone: '', relationship: '', medicalNotes: '' };

export function ProfileBody() {
  const router = useRouter();
  const client = useQueryClient();
  const { data: me } = useMe();
  const colors = useTheme();
  const contact = useApi(['contact'], '/api/me/contact', MaybeContactResponse);
  const [theme, setTheme] = useState<ThemeChoice>('system');
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<Contact>(EMPTY);

  useEffect(() => {
    void loadThemeChoice().then(setTheme);
    void notificationsAllowed().then(setAllowed);
  }, []);

  const saved = contact.data?.contact;
  const save = useSend(() => api('/api/me/contact', OkResponse, { method: 'PUT', body: form }), {
    success: 'Saved',
    onDone: () => setEditing(false),
  });
  const valid = EmergencyContactInput.safeParse(form).success;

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
            setForm(saved ? { ...saved, medicalNotes: saved.medicalNotes ?? '' } : EMPTY);
            setEditing(true);
          }}
        />
      </ListSection>

      <ListSection title="Account">
        <ListRow
          icon={Megaphone}
          iconColor={colors.tilePurple}
          title="Announcements"
          onPress={() => router.push('/announcements')}
        />
        <ListRow
          icon={KeyRound}
          iconColor={colors.tileGray}
          title="Change password"
          onPress={() => router.push('/password')}
        />
      </ListSection>

      <ListSection title="Theme" icon={Palette} inset>
        <FilterRow
          options={THEMES}
          value={theme}
          onChange={(choice) => {
            setTheme(choice);
            void saveThemeChoice(choice).then(() =>
              client.invalidateQueries({ queryKey: ['theme-choice'] }),
            );
          }}
        />
      </ListSection>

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
        <Field
          label="Contact name"
          value={form.contactName}
          onChangeText={(contactName) => setForm((old) => ({ ...old, contactName }))}
        />
        <Field
          label="Phone"
          keyboardType="phone-pad"
          value={form.contactPhone}
          onChangeText={(contactPhone) => setForm((old) => ({ ...old, contactPhone }))}
        />
        <Field
          label="Relationship"
          value={form.relationship}
          onChangeText={(relationship) => setForm((old) => ({ ...old, relationship }))}
        />
        <Field
          label="Medical notes (optional)"
          multiline
          maxLength={500}
          className="min-h-24 py-3"
          textAlignVertical="top"
          value={form.medicalNotes}
          onChangeText={(medicalNotes) => setForm((old) => ({ ...old, medicalNotes }))}
        />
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
