import { PASSWORD_RULES, type Role } from '@semblee/shared';
import {
  BellRing,
  Check,
  CircleCheck,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react-native';
import { useRef, type ComponentRef, type Dispatch, type SetStateAction } from 'react';
import { TextInput, View } from 'react-native';
import { Callout } from '@/components/callout';
import { Field } from '@/components/field';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { ContactFields, type ContactForm } from '@/features/profile/contact-fields';
import { useTheme } from '@/lib/theme';

export function StepTitle({ title, body }: { title: string; body?: string }) {
  return (
    <View className="gap-1">
      <Text accessibilityRole="header" className="text-2xl font-bold">
        {title}
      </Text>
      {body ? <Text className="text-muted-foreground">{body}</Text> : null}
    </View>
  );
}

function IconLine({ icon: Icon, text }: { icon: LucideIcon; text: string }) {
  const theme = useTheme();
  return (
    <View className="flex-row items-center gap-3">
      <View
        className="h-10 w-10 items-center justify-center rounded-control"
        style={{ backgroundColor: theme.brandTint }}
      >
        <Icon size={20} color={theme.brand} />
      </View>
      <Text className="flex-1 font-semibold">{text}</Text>
    </View>
  );
}

export function WelcomeStep({ school, kind }: { school: string; kind: 'new' | 'back' }) {
  if (kind === 'back') {
    return (
      <>
        <StepTitle title="Welcome back" body="SEMBLEE has a new look. Here’s a quick tour." />
        <Card>
          <IconLine icon={Sparkles} text="A cleaner look, same buttons in the same places" />
          <IconLine icon={ShieldCheck} text="Alerts and drills work exactly as before" />
        </Card>
      </>
    );
  }
  return (
    <>
      <StepTitle
        title="Welcome to SEMBLEE"
        body={`SEMBLEE helps ${school} keep everyone safe in an emergency.`}
      />
      <Card>
        <IconLine icon={BellRing} text="Alerts reach your phone" />
        <IconLine icon={ShieldCheck} text="Tell your adviser you’re safe" />
        <IconLine icon={MapPin} text="Know where to go" />
      </Card>
    </>
  );
}

/** Placeholder wording. FOR SCHOOL REVIEW: see docs/decisions.md. */
export function ConsentStep({ school }: { school: string }) {
  return (
    <>
      <StepTitle title="Your privacy" />
      <Card>
        <Text>SEMBLEE helps {school} reach and account for you in an emergency.</Text>
        <Text>
          We keep only your name, class and username, your safety status during an alert, and the
          emergency contact you choose to add.
        </Text>
        <Text>
          Your spot on the map is shared only during an alert or when you tap Share my location. It
          is deleted 24 hours after the alert ends.
        </Text>
        <Text>
          Your emergency contact is visible to you, and to the health office only during an active
          alert. Each time they view it, the view is recorded.
        </Text>
      </Card>
      <Callout icon={Lock} title="Private by design">
        No birthdate, address, photos or GPS tracking. Your school’s data stays within your school.
      </Callout>
    </>
  );
}

export type PasswordForm = { current: string; next: string; again: string };

export function PasswordStep({
  form,
  setForm,
  onSubmit,
}: {
  form: PasswordForm;
  setForm: Dispatch<SetStateAction<PasswordForm>>;
  onSubmit: () => void;
}) {
  const next = useRef<ComponentRef<typeof TextInput>>(null);
  const again = useRef<ComponentRef<typeof TextInput>>(null);
  const secure = {
    icon: Lock,
    secureTextEntry: true,
    autoCapitalize: 'none',
    autoCorrect: false,
  } as const;
  return (
    <>
      <StepTitle title="Choose your password" />
      <View className="gap-1">
        {PASSWORD_RULES.map((rule) => (
          <Text key={rule} className="text-muted-foreground">
            • {rule}
          </Text>
        ))}
      </View>
      <Field
        label="Temporary password"
        {...secure}
        value={form.current}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => next.current?.focus()}
        onChangeText={(current) => setForm((old) => ({ ...old, current }))}
      />
      <Field
        ref={next}
        label="New password"
        {...secure}
        value={form.next}
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => again.current?.focus()}
        onChangeText={(value) => setForm((old) => ({ ...old, next: value }))}
      />
      <Field
        ref={again}
        label="New password again"
        {...secure}
        value={form.again}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        onChangeText={(value) => setForm((old) => ({ ...old, again: value }))}
      />
      {form.again.length > 0 && form.next !== form.again ? (
        <Text className="font-semibold text-destructive">Passwords don’t match.</Text>
      ) : null}
    </>
  );
}

export function AlertsStep() {
  return (
    <>
      <StepTitle
        title="Turn on alerts"
        body="SEMBLEE needs notifications to warn you in an emergency."
      />
      <Text className="text-muted-foreground">
        Delivery is usually seconds but not guaranteed. Battery saver, Do Not Disturb and silent
        mode can delay or mute an alert.
      </Text>
      <Callout icon={BellRing} title="Keep notifications on">
        SEMBLEE can’t promise delivery or override silent mode. Keep notifications on.
      </Callout>
    </>
  );
}

export function ContactStep({
  form,
  setForm,
}: {
  form: ContactForm;
  setForm: Dispatch<SetStateAction<ContactForm>>;
}) {
  return (
    <>
      <StepTitle
        title="Emergency contact"
        body="Only you can see this, plus the health office during an active alert."
      />
      <ContactFields form={form} setForm={setForm} />
    </>
  );
}

const NEXT_STEP: Record<Role, string> = {
  student: 'Know your evacuation area: open Map.',
  teacher: 'Mark today’s attendance in My Class.',
  admin: 'Check that every class has an adviser in Classes.',
};

export function DoneStep({ role, results }: { role: Role; results: string[] }) {
  const theme = useTheme();
  return (
    <>
      <View className="items-center gap-3 py-2">
        <View
          className="h-20 w-20 items-center justify-center rounded-full"
          style={{ backgroundColor: theme.brand }}
        >
          <Check size={44} color={theme.onBrand} />
        </View>
        <Text accessibilityRole="header" className="text-center text-2xl font-bold">
          You’re all set
        </Text>
      </View>
      {results.map((result) => (
        <Card key={result} className="flex-row items-center">
          <CircleCheck size={20} color={theme.brand} />
          <Text className="flex-1 font-semibold">{result}</Text>
        </Card>
      ))}
      <Callout tone="brand" icon={Sparkles} title="Recommended next step">
        {NEXT_STEP[role]}
      </Callout>
    </>
  );
}
