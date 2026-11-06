import { formatTime } from '../format';

export const RING_EXPIRY_MS = 2 * 60_000;

export type RingCommand = {
  sentAt: Date | string;
  dismissedAt: Date | string | null;
  expiresAt: Date | string;
};

export type RingOutcome = 'ringing' | 'heard' | 'no_response';

export function ringExpiry(sentAt: Date): Date {
  return new Date(sentAt.getTime() + RING_EXPIRY_MS);
}

export function ringOutcome(command: RingCommand, now: Date): RingOutcome {
  if (command.dismissedAt) return 'heard';
  return now.getTime() >= new Date(command.expiresAt).getTime() ? 'no_response' : 'ringing';
}

export function ringOutcomeText(command: RingCommand, now: Date): string {
  const outcome = ringOutcome(command, now);
  if (outcome === 'heard') return `Heard at ${formatTime(command.dismissedAt!)}`;
  return outcome === 'ringing' ? 'Ringing…' : 'No response';
}
