import i18n from '@/i18n';

/** 2220 -> "2,220" in the app's language. */
export function formatNumber(value: number): string {
  return new Intl.NumberFormat(i18n.language).format(value);
}
