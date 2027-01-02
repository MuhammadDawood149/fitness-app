import i18n from '@/i18n';

/** Urdu with the digits 0 to 9, as on receipts and in most apps (FR-7.6). */
const locale = () => (i18n.language === 'ur' ? 'ur-PK-u-nu-latn' : i18n.language);

/** 2220 -> "2,220" in the app's language. */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat(locale()).format(value);
}

/** 8.75 -> "8.8": macros show at most 1 decimal (NFR-1.12). */
export function formatMacro(value: number): string {
  return new Intl.NumberFormat(locale(), { maximumFractionDigits: 1 }).format(value);
}

/** 1230 minutes after midnight -> "8:30 PM" in the app's language. */
export function formatClock(minutes: number): string {
  return new Intl.DateTimeFormat(locale(), {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'UTC',
  }).format(new Date(minutes * 60_000));
}

/** "2026-12-28" -> "Mon, Dec 28" in the app's language. */
export function formatDay(isoDate: string): string {
  return new Intl.DateTimeFormat(locale(), {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** "2000-05-17" -> "May 17, 2000" in the app's language. */
export function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat(locale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** "2026-12-01" -> "December 2026" in the app's language. */
export function formatMonth(isoDate: string): string {
  return new Intl.DateTimeFormat(locale(), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${isoDate}T00:00:00Z`));
}

/** "2026-12-28" -> "Mon" in the app's language. */
export function formatWeekday(isoDate: string): string {
  return new Intl.DateTimeFormat(locale(), { weekday: 'short', timeZone: 'UTC' }).format(
    new Date(`${isoDate}T00:00:00Z`),
  );
}

/** 1 -> "Monday" or "Mon", 7 -> "Sunday" or "Sun", in the app's language. */
export function weekdayName(weekday: number, length: 'long' | 'short' = 'long'): string {
  // 1 January 2024 was a Monday.
  return new Intl.DateTimeFormat(locale(), { weekday: length, timeZone: 'UTC' }).format(
    Date.UTC(2024, 0, weekday),
  );
}
