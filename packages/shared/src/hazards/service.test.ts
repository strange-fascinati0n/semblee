import { describe, expect, it } from 'vitest';
import { HazardReportInput, HazardReviewInput } from './schema';
import {
  alertDraftFromReport,
  canFileReport,
  canTransition,
  CLOSE_REASONS,
  countInLastHour,
  HAZARD_STATUSES,
  HAZARD_TYPES,
  hazardPlaceText,
  openHazardCount,
  reporterStatusText,
  shortDisplayName,
  shortName,
  staffStatusText,
  type HazardAction,
} from './service';

const ACTIONS: HazardAction[] = ['seen', 'escalate', 'link', 'resolve', 'close'];

describe('canTransition', () => {
  it('new becomes seen once, and seen is not seen again', () => {
    expect(canTransition('new', 'seen')).toBe(true);
    expect(canTransition('seen', 'seen')).toBe(false);
  });

  it('new and seen can be escalated, linked, resolved or closed', () => {
    for (const status of ['new', 'seen'] as const) {
      for (const action of ['escalate', 'link', 'resolve', 'close'] as const) {
        expect(canTransition(status, action)).toBe(true);
      }
    }
  });

  it('escalated, resolved and closed are final', () => {
    for (const status of ['escalated', 'resolved', 'closed'] as const) {
      for (const action of ACTIONS) expect(canTransition(status, action)).toBe(false);
    }
  });
});

describe('canFileReport', () => {
  it('allows 2 open', () => {
    expect(canFileReport({ openCount: 2, lastHourCount: 2 })).toEqual({ ok: true });
  });
  it('refuses at 3 open', () => {
    expect(canFileReport({ openCount: 3, lastHourCount: 3 })).toEqual({
      ok: false,
      code: 'too_many_open',
    });
  });
  it('refuses 5 in the last hour', () => {
    expect(canFileReport({ openCount: 0, lastHourCount: 5 })).toEqual({
      ok: false,
      code: 'rate_limited',
    });
  });
  it('an hour-old report drops out of the window', () => {
    const now = new Date('2026-12-03T03:00:00Z');
    const dates = [
      new Date('2026-12-03T02:00:00Z'), // exactly an hour: out
      new Date('2026-12-03T02:00:01Z'),
      new Date('2026-12-03T02:59:00Z'),
    ];
    expect(countInLastHour(dates, now)).toBe(2);
  });
});

describe('openHazardCount', () => {
  it('counts new and seen only', () => {
    expect(openHazardCount([...HAZARD_STATUSES, 'new'])).toBe(3);
  });
});

describe('alertDraftFromReport', () => {
  const expected = {
    fire: ['fire', 'critical'],
    smoke: ['fire', 'critical'],
    gas: ['other', 'critical'],
    electrical: ['other', 'serious'],
    injury: ['medical', 'serious'],
    structural: ['other', 'serious'],
    flooding: ['other', 'serious'],
    other: ['other', 'serious'],
  } as const;

  it('maps all 8 types to an alert type and severity', () => {
    for (const type of HAZARD_TYPES) {
      const draft = alertDraftFromReport({ type, where: 'Gym' });
      expect([draft.type, draft.severity]).toEqual(expected[type]);
    }
  });

  it('names the building and floor when there are some', () => {
    expect(
      alertDraftFromReport({ type: 'smoke', where: 'Chem lab' }, 'Main', '2nd floor').message,
    ).toBe('Smoke reported at Chem lab (Main, 2nd floor). Follow staff directions.');
  });

  it('leaves the place out without a building', () => {
    expect(alertDraftFromReport({ type: 'injury', where: 'Canteen' }).message).toBe(
      'Injury reported at Canteen. Follow staff directions.',
    );
  });

  it('trims a long where so the message fits 280', () => {
    const where = 'x'.repeat(120);
    const building = 'B'.repeat(60);
    const level = 'L'.repeat(60);
    const draft = alertDraftFromReport({ type: 'electrical', where }, building, level);
    expect(draft.message.length).toBeLessThanOrEqual(280);
    expect(draft.message).toContain('…');
    expect(draft.message.endsWith('Follow staff directions.')).toBe(true);
  });
});

describe('status text', () => {
  it('gives the reporter plain text and never a close reason', () => {
    expect(HAZARD_STATUSES.map(reporterStatusText)).toEqual([
      'Sent · waiting for the health office',
      'Seen by the health office',
      'Raised to a school alert',
      'Resolved',
      'Closed',
    ]);
    // The student function takes no reason at all.
    expect(reporterStatusText.length).toBe(1);
  });

  it('gives staff every close reason', () => {
    expect(CLOSE_REASONS.map((reason) => staffStatusText('closed', reason))).toEqual([
      'Closed · No action needed',
      'Closed · Duplicate',
      'Closed · False report',
    ]);
    expect(staffStatusText('new', null)).toBe('New');
    expect(staffStatusText('seen', null)).toBe('Seen');
    expect(staffStatusText('escalated', null)).toBe('Escalated to alert');
    expect(staffStatusText('resolved', null)).toBe('Resolved');
  });
});

describe('names and places', () => {
  it('shortens names to a last initial', () => {
    expect(shortName('Ana', 'Cruz')).toBe('Ana C.');
    expect(shortDisplayName('Nurse Santos')).toBe('Nurse S.');
    expect(shortDisplayName('Admin')).toBe('Admin');
  });

  const plan = {
    buildings: [{ id: 'main', name: 'Main', levels: [{ id: 'l2', name: '2nd floor' }] }],
  };
  it('names the place from the current plan', () => {
    expect(hazardPlaceText(plan, 'main', 'l2')).toBe('Main · 2nd floor');
    expect(hazardPlaceText(plan, 'gone', 'l1')).toBe('Building no longer on the map');
    expect(hazardPlaceText(plan, null, null)).toBe('Location not picked');
  });
});

describe('input schemas', () => {
  it('needs both building and floor, or neither', () => {
    const base = { type: 'fire', where: 'Gym' };
    expect(HazardReportInput.safeParse(base).success).toBe(true);
    expect(
      HazardReportInput.safeParse({ ...base, buildingId: 'main', levelId: 'l1' }).success,
    ).toBe(true);
    expect(HazardReportInput.safeParse({ ...base, buildingId: 'main' }).success).toBe(false);
  });

  it('trims where and needs 3 to 120 characters', () => {
    expect(HazardReportInput.safeParse({ type: 'fire', where: '  ab ' }).success).toBe(false);
    expect(HazardReportInput.safeParse({ type: 'fire', where: 'x'.repeat(121) }).success).toBe(
      false,
    );
  });

  it('needs a reason to close and an alert to link', () => {
    expect(HazardReviewInput.safeParse({ action: 'close' }).success).toBe(false);
    expect(HazardReviewInput.safeParse({ action: 'close', closeReason: 'duplicate' }).success).toBe(
      true,
    );
    expect(HazardReviewInput.safeParse({ action: 'link' }).success).toBe(false);
  });
});
