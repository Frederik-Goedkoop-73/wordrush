/**
 * Quest periods in the device's local time zone.
 *   daily  : resets at local midnight          key = local date YYYY-MM-DD
 *   weekly : resets Monday at local midnight   key = local date of that Monday
 * Built with local Date constructors, so daylight-saving changes (23/25-hour
 * days) are handled by the platform. Keys compare correctly as strings.
 */
import type { QuestPeriod } from '../types/quests';

const pad = (n: number) => String(n).padStart(2, '0');

export function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local midnight at the start of `d`'s day. */
export function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** Local midnight on the Monday of `d`'s week (weeks run Monday to Sunday). */
export function startOfLocalWeek(d: Date): Date {
  const daysSinceMonday = (d.getDay() + 6) % 7; // getDay: 0 = Sunday
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysSinceMonday);
}

export function periodKey(period: QuestPeriod, now: Date): string {
  return localDateKey(period === 'daily' ? startOfLocalDay(now) : startOfLocalWeek(now));
}

/** The moment the current period ends (next local midnight / next Monday midnight). */
export function nextReset(period: QuestPeriod, now: Date): Date {
  if (period === 'daily') return new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const monday = startOfLocalWeek(now);
  return new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7);
}

export function msUntilReset(period: QuestPeriod, now: Date): number {
  return Math.max(0, nextReset(period, now).getTime() - now.getTime());
}

/** "5h 12m", "2d 4h", "3m 07s" for the countdown label. */
export function formatCountdown(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${pad(m)}m`;
  return `${m}m ${pad(sec)}s`;
}

/** True when `key` is a well-formed YYYY-MM-DD string. */
export function isPeriodKey(key: unknown): key is string {
  return typeof key === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(key);
}
