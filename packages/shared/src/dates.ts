// Dates and age (FR-0.9, D-12).
// Dates travel as plain "YYYY-MM-DD" text in the phone's local date, never as Date objects,
// so a time zone can never move someone's birthday or "today" by a day.
import { z } from 'zod';

/** Users must be at least this old (FR-0.9, SRS section 11). */
export const MIN_AGE_YEARS = 16;

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDate(value: string): { year: number; month: number; day: number } | null {
  const match = ISO_DATE.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  // Reject dates that don't exist, like 2025-02-30. Date.UTC rolls them over, so compare back.
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

/** A real calendar date written as "YYYY-MM-DD". */
export const isoDateSchema = z.string().refine((value) => parseIsoDate(value) !== null, {
  message: 'Must be a real date as YYYY-MM-DD',
});

/**
 * Age in whole years on a given day.
 * Someone born on 29 February turns a year older on 1 March in years without a 29 February.
 */
export function ageOn(dateOfBirth: string, today: string): number {
  const birth = parseIsoDate(dateOfBirth);
  const now = parseIsoDate(today);
  if (!birth || !now) {
    throw new Error(`Invalid date: ${!birth ? dateOfBirth : today}`);
  }
  const hadBirthdayThisYear =
    now.month > birth.month || (now.month === birth.month && now.day >= birth.day);
  return now.year - birth.year - (hadBirthdayThisYear ? 0 : 1);
}

/** FR-0.9: is the user old enough to continue? */
export function isOldEnough(dateOfBirth: string, today: string): boolean {
  return ageOn(dateOfBirth, today) >= MIN_AGE_YEARS;
}

/** The date a number of days later (or earlier, if negative). */
export function addDays(date: string, days: number): string {
  const parts = parseIsoDate(date);
  if (!parts) throw new Error(`Invalid date: ${date}`);
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days))
    .toISOString()
    .slice(0, 10);
}
