import i18n from '@/i18n';

/** 2220 -> "2,220" in the app's language. */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat(i18n.language).format(value);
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
