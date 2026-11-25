import { describe, expect, it } from 'vitest';
import { ROLES } from '../permissions';
import {
  backTarget,
  onboardingSteps,
  placeTooltip,
  ROLE_TABS,
  tourSteps,
  type OnboardingInput,
} from './service';

const base: OnboardingInput = {
  role: 'student',
  consentAccepted: true,
  mustChangePassword: false,
  hasContact: true,
  notifications: { granted: true, canAskAgain: true, asked: false },
  onboarded: false,
  emergency: false,
};

describe('onboardingSteps', () => {
  it('walks a fresh student through every step', () => {
    const plan = onboardingSteps({
      ...base,
      consentAccepted: false,
      mustChangePassword: true,
      hasContact: null,
      notifications: { granted: false, canAskAgain: true, asked: false },
    });
    expect(plan).toEqual({
      steps: ['welcome', 'consent', 'password', 'alerts', 'contact', 'done'],
      welcome: 'new',
    });
  });

  it('greets an existing teacher with Welcome back, then the finish', () => {
    expect(onboardingSteps({ ...base, role: 'teacher', hasContact: null })).toEqual({
      steps: ['welcome', 'done'],
      welcome: 'back',
    });
  });

  it('skips the contact step for a student who has one', () => {
    expect(onboardingSteps(base).steps).not.toContain('contact');
    expect(onboardingSteps({ ...base, hasContact: false }).steps).toContain('contact');
  });

  it('skips alerts when granted, when Android stops asking, or when asked before', () => {
    const ask = (notifications: OnboardingInput['notifications']) =>
      onboardingSteps({ ...base, notifications }).steps.includes('alerts');
    expect(ask({ granted: true, canAskAgain: true, asked: false })).toBe(false);
    expect(ask({ granted: false, canAskAgain: false, asked: false })).toBe(false);
    expect(ask({ granted: false, canAskAgain: true, asked: true })).toBe(false);
    expect(ask({ granted: false, canAskAgain: true, asked: false })).toBe(true);
  });

  it('keeps only server-required steps during an emergency', () => {
    const plan = onboardingSteps({
      ...base,
      consentAccepted: false,
      mustChangePassword: true,
      hasContact: false,
      notifications: { granted: false, canAskAgain: true, asked: false },
      emergency: true,
    });
    expect(plan.steps).toEqual(['consent', 'password']);
    expect(onboardingSteps({ ...base, emergency: true }).steps).toEqual([]);
  });

  it('asks an onboarded phone only for what the server requires again', () => {
    expect(onboardingSteps({ ...base, onboarded: true, mustChangePassword: true }).steps).toEqual([
      'password',
    ]);
    expect(onboardingSteps({ ...base, onboarded: true }).steps).toEqual([]);
  });
});

describe('backTarget', () => {
  const steps = onboardingSteps({
    ...base,
    consentAccepted: false,
    mustChangePassword: true,
    hasContact: false,
    notifications: { granted: false, canAskAgain: true, asked: false },
  }).steps;

  it('has nowhere to go from the first step', () => {
    expect(backTarget(steps, 0, new Set())).toBeNull();
  });

  it('skips consent and password once saved', () => {
    const alerts = steps.indexOf('alerts');
    expect(backTarget(steps, alerts, new Set(['consent', 'password']))).toBe(0);
    expect(backTarget(steps, steps.indexOf('password'), new Set(['consent']))).toBe(0);
  });

  it('goes to an unfinished earlier step', () => {
    expect(backTarget(steps, steps.indexOf('contact'), new Set(['consent', 'password']))).toBe(
      steps.indexOf('alerts'),
    );
  });

  it('hides Back when only finished one-way steps are behind', () => {
    expect(backTarget(['password', 'done'], 1, new Set(['password']))).toBeNull();
  });
});

describe('placeTooltip', () => {
  const screen = { width: 400, height: 800 };
  const insets = { top: 24, bottom: 48, left: 0, right: 0 };
  const tooltip = { width: 300, height: 160 };

  it('goes below the target by default, arrow under its centre', () => {
    const place = placeTooltip({ x: 150, y: 100, width: 100, height: 48 }, screen, tooltip, insets);
    expect(place.placement).toBe('below');
    expect(place.y).toBe(160);
    expect(place.x).toBe(50);
    expect(place.arrowX).toBe(150);
  });

  it('flips above a tab near the bottom', () => {
    const tab = { x: 0, y: 720, width: 80, height: 56 };
    const place = placeTooltip(tab, screen, tooltip, insets);
    expect(place.placement).toBe('above');
    expect(place.y + tooltip.height).toBeLessThanOrEqual(tab.y);
  });

  it('clamps to the left and right edges and the insets', () => {
    const leftTab = placeTooltip({ x: 0, y: 720, width: 80, height: 56 }, screen, tooltip, {
      ...insets,
      left: 10,
    });
    expect(leftTab.x).toBe(26);
    expect(leftTab.arrowX).toBeGreaterThanOrEqual(20);
    const rightTab = placeTooltip(
      { x: 320, y: 720, width: 80, height: 56 },
      screen,
      tooltip,
      insets,
    );
    expect(rightTab.x + tooltip.width).toBe(384);
    expect(rightTab.arrowX).toBeLessThanOrEqual(tooltip.width - 20);
  });

  it('keeps a very tall tooltip on screen by centring it', () => {
    const tall = { width: 360, height: 700 };
    const place = placeTooltip({ x: 150, y: 400, width: 100, height: 48 }, screen, tall, insets);
    expect(place.placement).toBe('center');
    expect(place.y).toBeGreaterThanOrEqual(insets.top + 16);
    expect(place.x).toBeGreaterThanOrEqual(16);
  });

  it('centres steps without a target', () => {
    expect(placeTooltip(null, screen, tooltip, insets)).toMatchObject({
      placement: 'center',
      x: 50,
      y: 320,
      arrowX: null,
    });
  });
});

describe('tourSteps', () => {
  it.each(ROLES)('gives %s titled steps that start and end centred', (role) => {
    const steps = tourSteps(role);
    expect(steps[0]!.target).toBeNull();
    expect(steps.at(-1)!.target).toBeNull();
    for (const step of steps) {
      expect(step.title.length).toBeGreaterThan(0);
      expect(step.text.length).toBeGreaterThan(0);
    }
    expect(new Set(steps.map((step) => step.id)).size).toBe(steps.length);
  });

  it.each(ROLES)('only points %s at tabs that role has', (role) => {
    for (const step of tourSteps(role)) {
      if (step.target?.startsWith('tab.')) {
        expect(ROLE_TABS[role]).toContain(step.target.slice(4));
      }
    }
  });

  it('says where to reopen the tour per role', () => {
    expect(tourSteps('student').at(-1)!.text).toContain('Profile');
    expect(tourSteps('teacher').at(-1)!.text).toContain('More');
    expect(tourSteps('teacher')[0]!.text).toContain('health office');
  });
});
