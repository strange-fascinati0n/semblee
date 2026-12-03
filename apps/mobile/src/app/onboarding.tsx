import {
  backTarget,
  isValidNewPassword,
  MaybeContactResponse,
  ONBOARDING_LABELS,
  OkResponse,
  onboardingSteps,
  type OnboardingStep,
} from '@semblee/shared';
import { useQuery } from '@tanstack/react-query';
import { Redirect, useRouter } from 'expo-router';
import { ArrowLeft, ArrowRight } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { BackHandler, ScrollView, View } from 'react-native';
import { OfflineBar } from '@/components/banners';
import { BrandHeader } from '@/components/brand-header';
import { useNetwork } from '@/components/network';
import { Screen } from '@/components/screen';
import { Loading } from '@/components/states';
import { Stepper } from '@/components/stepper';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import {
  markNotificationsAsked,
  markOnboarded,
  markTourDone,
  usePhoneFlags,
} from '@/features/onboarding/storage';
import {
  AlertsStep,
  ConsentStep,
  ContactStep,
  DoneStep,
  PasswordStep,
  WelcomeStep,
  type PasswordForm,
} from '@/features/onboarding/steps';
import { contactValid, EMPTY_CONTACT, type ContactForm } from '@/features/profile/contact-fields';
import { api, errorMessage } from '@/lib/api';
import { useApi, useSend } from '@/lib/hooks';
import { fetchLive } from '@/lib/live';
import { haptic } from '@/lib/motion';
import { createChannels, registerDevice, requestNotifications } from '@/lib/notifications';
import { useAcceptConsent, useChangePassword, useMe } from '@/lib/session';

/**
 * First run as one stepped flow: only the steps that apply, in order. Consent and password are
 * the server's and always run; the rest wait while an alert, drill or ring is on.
 */
export default function Onboarding() {
  const router = useRouter();
  const { online } = useNetwork();
  const me = useMe();
  const user = me.data;
  const flags = usePhoneFlags(user?.id);
  const ready = Boolean(user?.consentAccepted && !user.mustChangePassword);
  const live = useQuery({ queryKey: ['live'], queryFn: fetchLive, enabled: ready });
  const contact = useApi(['contact'], '/api/me/contact', MaybeContactResponse, {
    enabled: ready && user?.role === 'student',
  });

  const [snapshot, setSnapshot] = useState<OnboardingStep[] | null>(null);
  const [current, setCurrent] = useState<OnboardingStep | null>(null);
  const [completed, setCompleted] = useState<Set<OnboardingStep>>(new Set());
  const [alertsOn, setAlertsOn] = useState<boolean | null>(null);
  const [contactSaved, setContactSaved] = useState<boolean | null>(null);
  const [password, setPassword] = useState<PasswordForm>({ current: '', next: '', again: '' });
  const [contactForm, setContactForm] = useState<ContactForm>(EMPTY_CONTACT);

  const accept = useAcceptConsent();
  const change = useChangePassword();
  const saveContact = useSend(
    () => api('/api/me/contact', OkResponse, { method: 'PUT', body: contactForm }),
    { success: 'Saved', onDone: () => finish('contact', () => setContactSaved(true)) },
  );

  const state = live.data;
  const emergency = Boolean(state?.alert?.state === 'active' || state?.drill || state?.ring);
  const plan = useMemo(() => {
    if (!user || !flags.data) return null;
    return onboardingSteps({
      role: user.role,
      consentAccepted: user.consentAccepted,
      mustChangePassword: user.mustChangePassword,
      hasContact: contact.data ? Boolean(contact.data.contact) : null,
      notifications: flags.data.notifications,
      onboarded: flags.data.onboarded,
      emergency,
    });
  }, [user, flags.data, contact.data, emergency]);

  // The first plan fixes the order; later a step drops out if it stops applying (accepted on
  // another phone, a contact turned up, an alert started), unless it's already done here.
  if (plan && !snapshot) {
    setSnapshot(plan.steps);
    setCurrent(plan.steps[0] ?? null);
  }
  const steps = (snapshot ?? []).filter(
    (step) => completed.has(step) || plan?.steps.includes(step),
  );
  const index = current ? steps.indexOf(current) : -1;
  const step = index >= 0 ? steps[index]! : (steps.find((s) => !completed.has(s)) ?? null);
  const back = step ? backTarget(steps, steps.indexOf(step), completed) : null;

  function finish(done: OnboardingStep, after?: () => void) {
    after?.();
    const nextDone = new Set(completed).add(done);
    setCompleted(nextDone);
    const at = steps.indexOf(done);
    setCurrent(steps.slice(at + 1).find((s) => !nextDone.has(s)) ?? null);
  }

  function goBack() {
    if (back === null) return false;
    haptic.selection();
    setCurrent(steps[back]!);
    return true;
  }

  useEffect(() => {
    const handler = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => handler.remove();
  });

  if (me.isError) return <Redirect href="/" />;
  if (!user || !flags.data || !plan) {
    return (
      <Screen edges={['top', 'left', 'right', 'bottom']}>
        <Loading />
      </Screen>
    );
  }
  // Nothing left (or an emergency removed what was left): Home, without the onboarded flag
  // unless the finish screen was reached.
  if (!step) return <Redirect href="/home" />;

  const results = [
    completed.has('consent') ? 'Privacy accepted' : null,
    completed.has('password') ? 'Password saved' : null,
    completed.has('alerts')
      ? alertsOn
        ? 'Alerts on'
        : `Alerts off: turn them on in ${user.role === 'student' ? 'Profile' : 'More → Profile'}`
      : null,
    completed.has('contact')
      ? contactSaved
        ? 'Contact added'
        : 'Contact: add later in Profile'
      : null,
  ].filter((line): line is string => Boolean(line));

  async function leave(withTour: boolean) {
    await markOnboarded(user!.id);
    if (!withTour) await markTourDone(user!.id);
    router.replace('/home');
  }

  const primary: { label: string; busy?: boolean; disabled?: boolean; run: () => void } = {
    welcome: { label: 'Get started', run: () => finish('welcome') },
    consent: {
      label: 'I agree',
      busy: accept.isPending,
      run: () =>
        accept.mutate(undefined, {
          onSuccess: () => finish('consent'),
          onError: () => haptic.error(),
        }),
    },
    password: {
      label: 'Save password',
      busy: change.isPending,
      disabled:
        !isValidNewPassword(password.next) || password.next !== password.again || !password.current,
      run: () =>
        change.mutate(
          { currentPassword: password.current, newPassword: password.next },
          { onSuccess: () => finish('password'), onError: () => haptic.error() },
        ),
    },
    alerts: {
      label: 'Turn on alerts',
      run: () => {
        void markNotificationsAsked();
        void createChannels(user?.role ?? 'student')
          .then(requestNotifications)
          .then((granted) => {
            void registerDevice();
            finish('alerts', () => setAlertsOn(granted));
          });
      },
    },
    contact: {
      label: 'Save contact',
      busy: saveContact.isPending,
      disabled: !contactValid(contactForm),
      run: () => saveContact.mutate(undefined),
    },
    done: { label: 'Start the tour', run: () => void leave(true) },
  }[step];

  const secondary: { label: string; run: () => void } | null =
    step === 'alerts'
      ? {
          label: 'Not now',
          run: () => {
            void markNotificationsAsked();
            finish('alerts', () => setAlertsOn(false));
          },
        }
      : step === 'contact'
        ? {
            label: 'I’ll add this later',
            run: () => finish('contact', () => setContactSaved(false)),
          }
        : step === 'done'
          ? { label: 'Skip tour', run: () => void leave(false) }
          : null;

  // Consent and password reach the server, and so does the contact.
  const needsNetwork = step === 'consent' || step === 'password' || step === 'contact';
  const offline = needsNetwork && !online;
  const showStepper = steps.length > 1;

  return (
    <Screen edges={['top', 'left', 'right', 'bottom']}>
      <OfflineBar />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="grow gap-5 p-5">
        <BrandHeader school={user.school.name} />
        <View className="gap-3">
          <Text className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Getting started
          </Text>
          {showStepper ? (
            <Stepper steps={steps.map((s) => ONBOARDING_LABELS[s])} current={steps.indexOf(step)} />
          ) : null}
        </View>
        {step === 'welcome' ? <WelcomeStep school={user.school.name} kind={plan.welcome} /> : null}
        {step === 'consent' ? <ConsentStep school={user.school.name} /> : null}
        {step === 'password' ? (
          <PasswordStep
            form={password}
            setForm={setPassword}
            onSubmit={() => {
              if (!primary.disabled && !primary.busy && online) primary.run();
            }}
          />
        ) : null}
        {step === 'alerts' ? <AlertsStep /> : null}
        {step === 'contact' ? <ContactStep form={contactForm} setForm={setContactForm} /> : null}
        {step === 'done' ? <DoneStep role={user.role} results={results} /> : null}
        {accept.isError && step === 'consent' ? (
          <Text className="font-semibold text-destructive">{errorMessage(accept.error)}</Text>
        ) : null}
        {change.isError && step === 'password' ? (
          <Text className="font-semibold text-destructive">{errorMessage(change.error)}</Text>
        ) : null}
      </ScrollView>
      <View className="gap-2 border-t border-border bg-background px-5 pb-3 pt-3">
        {offline ? (
          <Text className="text-center text-sm text-muted-foreground">You’re offline</Text>
        ) : null}
        <Button
          size="lg"
          iconRight={ArrowRight}
          disabled={primary.disabled || primary.busy || offline}
          onPress={primary.run}
        >
          <Text>{primary.label}</Text>
        </Button>
        <View className="flex-row items-center justify-between">
          {back !== null ? (
            <Button variant="ghost" icon={ArrowLeft} onPress={goBack}>
              <Text>Back</Text>
            </Button>
          ) : (
            <View />
          )}
          {secondary ? (
            <Button variant="ghost" onPress={secondary.run}>
              <Text>{secondary.label}</Text>
            </Button>
          ) : null}
        </View>
      </View>
    </Screen>
  );
}
