import i18n from '@/i18n';

/** 2220 -> "2,220" in the app's language. */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat(i18n.language).format(value);
}

/** 8.75 -> "8.8": macros show at most 1 decimal (NFR-1.12). */
export function formatMacro(value: number): string {
  return new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(value);
}

/** 1230 minutes after midnight -> "8:30 PM" in the app's language. */
export function formatClock(minutes: number): string {
  return new Intl.DateTimeFormat(i18n.language, {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(minutes * 60_000));
}

/** "2026-12-28" -> "Mon, Dec 28" in the app's language. */
export function formatDay(isoDate: string): string {
  return new Intl.DateTimeFormat(i18n.language, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** "2000-05-17" -> "May 17, 2000" in the app's language. */
export function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** "2026-12-01" -> "December 2026" in the app's language. */
export function formatMonth(isoDate: string): string {
  return new Intl.DateTimeFormat(i18n.language, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** "2026-12-28" -> "Mon" in the app's language. */
export function formatWeekday(isoDate: string): string {
  return new Intl.DateTimeFormat(i18n.language, { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

/** 1 -> "Monday" or "Mon", 7 -> "Sunday" or "Sun", in the app's language. */
export function weekdayName(weekday: number, length: 'long' | 'short' = 'long'): string {
  // 1 January 2024 was a Monday.
  return new Intl.DateTimeFormat(i18n.language, { weekday: length, timeZone: 'UTC' }).format(
    Date.UTC(2024, 0, weekday),
  );
}
