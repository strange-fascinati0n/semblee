import type { Role } from '../permissions';

/** First-run steps, in order. Consent and password are the server's; the rest are per phone. */
export type OnboardingStep = 'welcome' | 'consent' | 'password' | 'alerts' | 'contact' | 'done';

export const ONBOARDING_LABELS: Record<OnboardingStep, string> = {
  welcome: 'Welcome',
  consent: 'Privacy',
  password: 'Password',
  alerts: 'Alerts',
  contact: 'Contact',
  done: 'Done',
};

export type OnboardingInput = {
  role: Role;
  consentAccepted: boolean;
  mustChangePassword: boolean;
  /** null while unknown (before consent the contact can't be read yet). */
  hasContact: boolean | null;
  notifications: { granted: boolean; canAskAgain: boolean; asked: boolean };
  /** `semblee.onboarded.<userId>` is set on this phone. */
  onboarded: boolean;
  /** An active alert, a running drill or the ring: only what the server requires. */
  emergency: boolean;
};

export type OnboardingPlan = {
  steps: OnboardingStep[];
  /** Fresh accounts get "Welcome to SEMBLEE", existing ones "Welcome back". */
  welcome: 'new' | 'back';
};

/** Which steps apply now. An empty list means straight to Home. */
export function onboardingSteps(input: OnboardingInput): OnboardingPlan {
  const fresh = !input.consentAccepted || input.mustChangePassword;
  const welcome = fresh ? 'new' : 'back';
  const required: OnboardingStep[] = [];
  if (!input.consentAccepted) required.push('consent');
  if (input.mustChangePassword) required.push('password');

  // Emergencies win: nothing optional runs, and the flag stays unset so it runs next time.
  if (input.emergency || input.onboarded) return { steps: required, welcome };

  const steps: OnboardingStep[] = ['welcome', ...required];
  const { granted, canAskAgain, asked } = input.notifications;
  if (!granted && canAskAgain && !asked) steps.push('alerts');
  // Unknown counts as missing until it can be read; the flow drops the step if one turns up.
  if (input.role === 'student' && input.hasContact !== true) steps.push('contact');
  steps.push('done');
  return { steps, welcome };
}

/** Steps that can't be redone once finished: the server has it, or the system prompt was shown. */
const ONE_WAY: OnboardingStep[] = ['consent', 'password', 'alerts', 'contact'];

/**
 * Where Back goes from `index`: the nearest earlier step that can still be shown again. null
 * hides Back, and Android back leaves the app as before.
 */
export function backTarget(
  steps: OnboardingStep[],
  index: number,
  completed: ReadonlySet<OnboardingStep>,
): number | null {
  for (let i = index - 1; i >= 0; i--) {
    const step = steps[i]!;
    if (ONE_WAY.includes(step) && completed.has(step)) continue;
    return i;
  }
  return null;
}

// ─── Spotlight tour ──────────────────────────────────────────────────────────────────────────

export type TabName =
  'home' | 'alerts' | 'map' | 'my-class' | 'drills' | 'hotlines' | 'messages' | 'profile' | 'more';

/** The tab bar each role sees, in order. */
export const ROLE_TABS: Record<Role, TabName[]> = {
  admin: ['home', 'alerts', 'map', 'drills', 'more'],
  teacher: ['home', 'map', 'my-class', 'drills', 'more'],
  student: ['home', 'map', 'hotlines', 'messages', 'profile'],
};

/** `tab.<name>` for tab buttons; other ids (Home cards) are added by later features. */
export type TourTargetId = `tab.${TabName}` | `home.${string}`;

export type TourStep = {
  id: string;
  /** null: a centred tooltip over a full dim. */
  target: TourTargetId | null;
  title: string;
  text: string;
};

const INTRO = (role: Role): TourStep => ({
  id: 'during-alert',
  target: null,
  title: 'During an alert',
  text:
    role === 'student'
      ? 'A red bar appears at the top. Tap I AM SAFE or Need help so your adviser knows. Drills show in blue.'
      : 'A red bar appears at the top. Tap I AM SAFE or Need help so the health office knows. Drills show in blue.',
});

/** Home card steps go here (e.g. `home.today`), between the intro and the tabs. */
const HOME_CARD_STEPS: Record<Role, TourStep[]> = { admin: [], teacher: [], student: [] };

const TAB_STEPS: Record<Role, TourStep[]> = {
  student: [
    {
      id: 'home',
      target: 'tab.home',
      title: 'Home',
      text: 'Your status, school news and quick calls.',
    },
    {
      id: 'map',
      target: 'tab.map',
      title: 'Map',
      text: 'Where to go in an emergency. Your location is shared only during an alert or when you choose to.',
    },
    {
      id: 'hotlines',
      target: 'tab.hotlines',
      title: 'Hotlines',
      text: 'Call emergency numbers with one tap, or report a hazard.',
    },
    {
      id: 'messages',
      target: 'tab.messages',
      title: 'Messages',
      text: 'Chat with your adviser and your class.',
    },
    {
      id: 'profile',
      target: 'tab.profile',
      title: 'Profile',
      text: 'Your emergency contact, appearance and this tour.',
    },
  ],
  teacher: [
    {
      id: 'my-class',
      target: 'tab.my-class',
      title: 'My Class',
      text: 'Your students, attendance and who needs help during an alert.',
    },
    {
      id: 'drills',
      target: 'tab.drills',
      title: 'Drills',
      text: 'Start a class drill and confirm students at the evacuation area.',
    },
    {
      id: 'map',
      target: 'tab.map',
      title: 'Map',
      text: 'The floor plan and where students are during an alert.',
    },
    {
      id: 'more',
      target: 'tab.more',
      title: 'More',
      text: 'Messages, announcements, hotlines, your profile and this tour.',
    },
  ],
  admin: [
    {
      id: 'alerts',
      target: 'tab.alerts',
      title: 'Alerts',
      text: 'Trigger an alert with a deliberate slide. Past alerts are listed here.',
    },
    {
      id: 'drills',
      target: 'tab.drills',
      title: 'Drills',
      text: 'Start a school drill and read the report afterwards.',
    },
    {
      id: 'map',
      target: 'tab.map',
      title: 'Map',
      text: 'The floor plan and where students are during an alert.',
    },
    {
      id: 'more',
      target: 'tab.more',
      title: 'More',
      text: 'Messages, requests, teachers, classes, settings and hotlines.',
    },
  ],
};

export function tourSteps(role: Role): TourStep[] {
  return [
    INTRO(role),
    ...HOME_CARD_STEPS[role],
    ...TAB_STEPS[role],
    {
      id: 'ready',
      target: null,
      title: 'You’re ready',
      text: `Open App tour from ${role === 'student' ? 'Profile' : 'More'} any time.`,
    },
  ];
}

// ─── Tooltip placement ───────────────────────────────────────────────────────────────────────

export type Rect = { x: number; y: number; width: number; height: number };
export type Size = { width: number; height: number };
export type Insets = { top: number; bottom: number; left: number; right: number };

export type TooltipPlacement = {
  placement: 'below' | 'above' | 'center';
  x: number;
  y: number;
  /** Where the arrow points, from the tooltip's left edge; null when centred. */
  arrowX: number | null;
};

/** Space between the highlight and the tooltip, and the minimum gap to the screen edges. */
export const TOOLTIP_GAP = 12;
export const SCREEN_MARGIN = 16;
const ARROW_EDGE = 20;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), Math.max(min, max));

/**
 * Below the target by default, above when it doesn't fit, centred when neither does (very large
 * text). Always inside the safe area, never off screen.
 */
export function placeTooltip(
  target: Rect | null,
  screen: Size,
  tooltip: Size,
  insets: Insets,
): TooltipPlacement {
  const left = insets.left + SCREEN_MARGIN;
  const right = screen.width - insets.right - SCREEN_MARGIN;
  const top = insets.top + SCREEN_MARGIN;
  const bottom = screen.height - insets.bottom - SCREEN_MARGIN;
  const center = (): TooltipPlacement => ({
    placement: 'center',
    x: clamp((screen.width - tooltip.width) / 2, left, right - tooltip.width),
    y: clamp((screen.height - tooltip.height) / 2, top, bottom - tooltip.height),
    arrowX: null,
  });
  if (!target) return center();

  const x = clamp(target.x + target.width / 2 - tooltip.width / 2, left, right - tooltip.width);
  const arrowX = clamp(target.x + target.width / 2 - x, ARROW_EDGE, tooltip.width - ARROW_EDGE);
  const below = target.y + target.height + TOOLTIP_GAP;
  if (below + tooltip.height <= bottom) return { placement: 'below', x, y: below, arrowX };
  const above = target.y - TOOLTIP_GAP - tooltip.height;
  if (above >= top) return { placement: 'above', x, y: above, arrowX };
  return center();
}
