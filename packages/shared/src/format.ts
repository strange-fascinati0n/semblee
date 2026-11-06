/** Manila has no daylight saving, so a fixed offset is exact and needs no Intl time zone data. */
const MANILA_OFFSET_MS = 8 * 60 * 60 * 1000;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

type DateInput = Date | string | number;

function toManila(input: DateInput): Date {
  return new Date(new Date(input).getTime() + MANILA_OFFSET_MS);
}

export function formatDate(input: DateInput): string {
  const d = toManila(input);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function formatTime(input: DateInput): string {
  const d = toManila(input);
  const hours = d.getUTCHours();
  const minutes = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hours % 12 === 0 ? 12 : hours % 12}:${minutes} ${hours < 12 ? 'AM' : 'PM'}`;
}

export function formatDateTime(input: DateInput): string {
  return `${formatDate(input)} · ${formatTime(input)}`;
}

/** The Asia/Manila calendar date as YYYY-MM-DD; attendance is keyed on this. */
export function manilaDateKey(input: DateInput): string {
  return toManila(input).toISOString().slice(0, 10);
}

/** Digits a phone can dial. Keeps Philippine numbers in their local 0-prefixed form. */
export function normalizePhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('63') && digits.length === 12) return `0${digits.slice(2)}`;
  return digits;
}

export function formatPhone(raw: string): string {
  const n = normalizePhone(raw);
  if (/^09\d{9}$/.test(n)) return `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7)}`;
  if (/^02\d{8}$/.test(n)) return `(02) ${n.slice(2, 6)} ${n.slice(6)}`;
  if (/^\d{8}$/.test(n)) return `${n.slice(0, 4)} ${n.slice(4)}`;
  if (/^\d{7}$/.test(n)) return `${n.slice(0, 3)} ${n.slice(3)}`;
  return n;
}

/** m:ss for the check-in countdown. */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
