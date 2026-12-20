// D-35: the app sends "today" (the phone's local date). Every time zone on Earth is between
// UTC-12 and UTC+14, so the phone's date is always the server's UTC date, the day before, or the
// day after. Anything further away is refused.

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** True if `today` (YYYY-MM-DD) is within one day of `now`'s UTC date. */
export function isTodayAcceptable(today: string, now: Date): boolean {
  const phoneDay = Date.parse(`${today}T00:00:00Z`);
  if (Number.isNaN(phoneDay)) return false;
  const serverDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.abs(phoneDay - serverDay) <= MS_PER_DAY;
}
