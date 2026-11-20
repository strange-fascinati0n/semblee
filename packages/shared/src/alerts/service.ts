export const ALERT_TYPES = ['fire', 'earthquake', 'medical', 'other'] as const;
export type AlertType = (typeof ALERT_TYPES)[number];

export const ALERT_SEVERITIES = ['advisory', 'serious', 'critical'] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export type AlertState = 'active' | 'ended' | 'cancelled';
export type AlertAction = 'update' | 'end' | 'cancel';

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  fire: 'Fire',
  earthquake: 'Earthquake',
  medical: 'Medical',
  other: 'Other',
};

/** `text` colors reach 4.5:1 on their own background. */
export const SEVERITY_META: Record<
  AlertSeverity,
  { label: string; background: string; text: string }
> = {
  advisory: { label: 'Advisory', background: '#F9A825', text: '#1F1600' },
  serious: { label: 'Serious', background: '#BF5B00', text: '#FFFFFF' },
  critical: { label: 'Critical', background: '#D32F2F', text: '#FFFFFF' },
};

/** Quick messages, naming the school's own evacuation area. */
export function alertTemplates(area: string): Record<AlertType, [string, string, string]> {
  return {
    fire: [
      `Evacuate using the nearest stairs. Go to the ${area}.`,
      'Fire reported. Leave the building calmly. Do not use the elevator.',
      'Stay away from the affected area and follow your adviser.',
    ],
    earthquake: [
      'Drop, cover and hold on. Wait for the shaking to stop.',
      `Shaking has stopped. Evacuate to the ${area} using the stairs.`,
      'Aftershock possible. Stay at your assembly point.',
    ],
    medical: [
      'Medical emergency. Keep hallways clear for the clinic team.',
      'Stay in your room until told otherwise.',
      'First responders are on the way. Follow staff directions.',
    ],
    other: [
      'Emergency on campus. Follow your adviser’s instructions.',
      'Stay in your room and wait for further instructions.',
      `Evacuate to the ${area} using the nearest stairs.`,
    ],
  };
}

/** Kept for older callers: the first school's wording. */
export const ALERT_TEMPLATES = alertTemplates('school grounds');

/** Only an active alert can change, and ending or cancelling it is final. */
export function canTransitionAlert(state: AlertState, action: AlertAction): boolean {
  void action;
  return state === 'active';
}

export function canStartAlert(activeAlertCount: number): boolean {
  return activeAlertCount === 0;
}

export type AppStage = 'prelaunch' | 'live';
export const TEST_PREFIX = 'TEST · ';

export function applyStagePrefix(message: string, stage: AppStage): string {
  if (stage !== 'prelaunch' || message.startsWith(TEST_PREFIX)) return message;
  return `${TEST_PREFIX}${message}`;
}

export function alertTitle(type: AlertType, severity: AlertSeverity): string {
  return `${ALERT_TYPE_LABELS[type]} · ${SEVERITY_META[severity].label}`.toUpperCase();
}

/** How far the device clock is ahead of the server, using the round trip's midpoint. */
export function clockOffsetMs(input: {
  sentAtDevice: number;
  serverTime: number;
  receivedAtDevice: number;
}): number {
  const midpoint = (input.sentAtDevice + input.receivedAtDevice) / 2;
  return Math.round(midpoint - input.serverTime);
}

/** A device timestamp expressed on the server's clock. */
export function correctDeviceTime(deviceTimeMs: number, offsetMs: number): number {
  return deviceTimeMs - offsetMs;
}

export function chunk<T>(items: T[], size: number): T[][] {
  if (size <= 0) throw new Error('Chunk size must be positive.');
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) chunks.push(items.slice(i, i + size));
  return chunks;
}

export const ALL_CLEAR_BANNER_MS = 30 * 60_000;

export type BannerKind = 'active' | 'all_clear' | 'cancelled' | 'none';

export function bannerKind(
  alert: { state: AlertState; endedAt: Date | string | null } | null,
  now: Date,
): BannerKind {
  if (!alert) return 'none';
  if (alert.state === 'active') return 'active';
  if (!alert.endedAt) return 'none';
  const age = now.getTime() - new Date(alert.endedAt).getTime();
  if (age > ALL_CLEAR_BANNER_MS) return 'none';
  return alert.state === 'ended' ? 'all_clear' : 'cancelled';
}
