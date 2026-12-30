// What the progress routes need from the database (Phase 3). Part of `Store` in deps.ts.
import type { CheckIn, DayWeight, Measurement, Water, WeekFacts } from '@easyfit/shared';

export interface ProgressStore {
  /** Every weight, oldest first. */
  allWeights(): Promise<DayWeight[]>;

  /** Saves a whole check-in, all or nothing, and replaces that day's if there is one. */
  saveCheckIn(checkIn: CheckIn): Promise<void>;
  /** From one date to another, both included, newest first. */
  checkInsBetween(from: string, to: string): Promise<CheckIn[]>;
  /** The newest ones on or before a date, newest first. */
  latestCheckIns(onOrBefore: string, limit: number): Promise<CheckIn[]>;

  /** Newest first. */
  measurements(limit: number): Promise<Measurement[]>;
  saveMeasurement(measurement: Measurement): Promise<void>;

  /** The newest water log on or before a date. */
  latestWater(onOrBefore: string): Promise<(Water & { date: string }) | null>;
  saveWater(date: string, water: Water): Promise<void>;

  /** The days with food, a check-in or a finished workout, in any order. */
  activeDays(): Promise<{ food: string[]; checkIn: string[]; workout: string[] }>;
  /** Calories and protein of each day with at least one entry. */
  foodDaysBetween(
    from: string,
    to: string,
  ): Promise<{ date: string; kcal: number; proteinG: number }[]>;
  /** The plan the user had at the end of a day, also if it was replaced later (P3-D-5). */
  planOn(date: string): Promise<WeekFacts['plan']>;
}

/** The food entries of a few days, added up per day. */
export function sumDays(entries: { date: string; kcal: number; proteinG: number }[]) {
  const days = new Map<string, { date: string; kcal: number; proteinG: number }>();
  for (const { date, kcal, proteinG } of entries) {
    const day = days.get(date) ?? { date, kcal: 0, proteinG: 0 };
    day.kcal += kcal;
    day.proteinG += proteinG;
    days.set(date, day);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}
