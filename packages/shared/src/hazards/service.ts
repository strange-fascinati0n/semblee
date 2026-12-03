import type { AlertSeverity, AlertType } from '../alerts/service';

export const HAZARD_TYPES = [
  'fire',
  'smoke',
  'gas',
  'electrical',
  'injury',
  'structural',
  'flooding',
  'other',
] as const;
export type HazardType = (typeof HAZARD_TYPES)[number];

export const HAZARD_TYPE_LABELS: Record<HazardType, string> = {
  fire: 'Fire',
  smoke: 'Smoke',
  gas: 'Gas or chemical smell',
  electrical: 'Electrical (sparks, exposed wires)',
  injury: 'Injury',
  structural: 'Structural damage',
  flooding: 'Flooding or leak',
  other: 'Other',
};

/** Short names for chips and grid tiles, where the full label won't fit. */
export const HAZARD_SHORT_LABELS: Record<HazardType, string> = {
  fire: 'Fire',
  smoke: 'Smoke',
  gas: 'Gas or chemical',
  electrical: 'Electrical',
  injury: 'Injury',
  structural: 'Structural',
  flooding: 'Flooding or leak',
  other: 'Other',
};

export const HAZARD_STATUSES = ['new', 'seen', 'escalated', 'resolved', 'closed'] as const;
export type HazardStatus = (typeof HAZARD_STATUSES)[number];

export const CLOSE_REASONS = ['no_action', 'duplicate', 'false_report'] as const;
export type CloseReason = (typeof CLOSE_REASONS)[number];

export const CLOSE_REASON_LABELS: Record<CloseReason, string> = {
  no_action: 'No action needed',
  duplicate: 'Duplicate',
  false_report: 'False report',
};

export type HazardAction = 'seen' | 'escalate' | 'link' | 'resolve' | 'close';

/** New becomes seen once; new or seen can be escalated, linked, resolved or closed; the rest are final. */
export function canTransition(status: HazardStatus, action: HazardAction): boolean {
  if (action === 'seen') return status === 'new';
  return status === 'new' || status === 'seen';
}

export const isOpenHazard = (status: HazardStatus) => status === 'new' || status === 'seen';

/** Open reports (new + seen), the count behind the admin badge. */
export const openHazardCount = (statuses: HazardStatus[]) => statuses.filter(isOpenHazard).length;

export const MAX_OPEN_REPORTS = 3;
export const MAX_REPORTS_PER_HOUR = 5;
export const HOUR_MS = 60 * 60_000;

export const TOO_MANY_OPEN_TEXT =
  'You already have 3 open reports. The health office will get to them soon.';
export const RATE_LIMITED_TEXT =
  "You've sent 5 reports in the last hour. Call a hotline if it's urgent.";
export const ALREADY_REVIEWED_TEXT = 'Another admin already handled this report.';

export type FileCheck = { ok: true } | { ok: false; code: 'too_many_open' | 'rate_limited' };

export function canFileReport(counts: { openCount: number; lastHourCount: number }): FileCheck {
  if (counts.openCount >= MAX_OPEN_REPORTS) return { ok: false, code: 'too_many_open' };
  if (counts.lastHourCount >= MAX_REPORTS_PER_HOUR) return { ok: false, code: 'rate_limited' };
  return { ok: true };
}

/** Reports filed in the rolling hour before `now`; an hour-old one has dropped out. */
export function countInLastHour(dates: (Date | string)[], now: Date): number {
  return dates.filter((date) => now.getTime() - new Date(date).getTime() < HOUR_MS).length;
}

const ALERT_TYPE_FOR: Record<HazardType, AlertType> = {
  fire: 'fire',
  smoke: 'fire',
  gas: 'other',
  electrical: 'other',
  injury: 'medical',
  structural: 'other',
  flooding: 'other',
  other: 'other',
};

const CRITICAL: HazardType[] = ['fire', 'smoke', 'gas'];
export const ALERT_MESSAGE_MAX = 280;

/** What Trigger alert starts with; the admin edits it before sending. */
export function alertDraftFromReport(
  report: { type: HazardType; where: string },
  buildingName?: string | null,
  levelName?: string | null,
): { type: AlertType; severity: AlertSeverity; message: string } {
  const place = [buildingName, levelName].filter(Boolean).join(', ');
  const build = (where: string) =>
    `${HAZARD_TYPE_LABELS[report.type]} reported at ${where}${place ? ` (${place})` : ''}. Follow staff directions.`;
  const where = report.where.trim();
  let message = build(where);
  if (message.length > ALERT_MESSAGE_MAX) {
    const room = Math.max(1, where.length - (message.length - ALERT_MESSAGE_MAX) - 1);
    message = build(`${where.slice(0, room).trimEnd()}…`);
  }
  return {
    type: ALERT_TYPE_FOR[report.type],
    severity: CRITICAL.includes(report.type) ? 'critical' : 'serious',
    message: message.slice(0, ALERT_MESSAGE_MAX),
  };
}

const REPORTER_TEXT: Record<HazardStatus, string> = {
  new: 'Sent · waiting for the health office',
  seen: 'Seen by the health office',
  escalated: 'Raised to a school alert',
  resolved: 'Resolved',
  closed: 'Closed',
};

/** What the reporter reads. Never the close reason, which is staff-only. */
export const reporterStatusText = (status: HazardStatus) => REPORTER_TEXT[status];

export function staffStatusText(status: HazardStatus, closeReason: CloseReason | null): string {
  switch (status) {
    case 'new':
      return 'New';
    case 'seen':
      return 'Seen';
    case 'escalated':
      return 'Escalated to alert';
    case 'resolved':
      return 'Resolved';
    case 'closed':
      return closeReason ? `Closed · ${CLOSE_REASON_LABELS[closeReason]}` : 'Closed';
  }
}

/** "Ana C." for pushes: first name and last initial. */
export function shortName(firstName: string, lastName: string): string {
  const initial = lastName.trim().charAt(0);
  return initial ? `${firstName.trim()} ${initial.toUpperCase()}.` : firstName.trim();
}

/** Staff have one display name: its first word and the last word's initial. */
export function shortDisplayName(displayName: string): string {
  const words = displayName.trim().split(/\s+/);
  if (words.length < 2) return words[0] ?? '';
  return shortName(words[0]!, words[words.length - 1]!);
}

type PlanLike = {
  buildings: { id: string; name: string; levels: { id: string; name: string }[] }[];
} | null;

/** Building · floor from the current plan, by name. */
export function hazardPlaceText(
  plan: PlanLike,
  buildingId: string | null,
  levelId: string | null,
): string {
  if (!buildingId) return 'Location not picked';
  const building = plan?.buildings.find((item) => item.id === buildingId);
  if (!building) return 'Building no longer on the map';
  const level = building.levels.find((item) => item.id === levelId);
  return level ? `${building.name} · ${level.name}` : building.name;
}

/** Building and level names for the alert draft, or nulls when they're gone. */
export function hazardPlaceNames(
  plan: PlanLike,
  buildingId: string | null,
  levelId: string | null,
): { buildingName: string | null; levelName: string | null } {
  const building = plan?.buildings.find((item) => item.id === buildingId);
  const level = building?.levels.find((item) => item.id === levelId);
  return { buildingName: building?.name ?? null, levelName: level?.name ?? null };
}
