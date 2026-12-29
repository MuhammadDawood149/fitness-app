// The gym rules of the Phase 2 SRS, section 3: fixed code, no AI. The phone uses them to show
// hints, summaries and records without internet, and the backend gets the same numbers (P2-D-2).
import { z } from 'zod';
import type { Equipment, Experience, UnitSystem } from './enums.ts';
import { roundTo1Decimal } from './units.ts';

// The database uses the same names.
export const muscleSchema = z.enum([
  'chest',
  'back',
  'shoulders',
  'biceps',
  'triceps',
  'forearms',
  'core',
  'quads',
  'hamstrings',
  'glutes',
  'calves',
]);
export type Muscle = z.infer<typeof muscleSchema>;

export const jointSchema = z.enum(['knee', 'lower_back', 'shoulder', 'elbow', 'wrist']);
export type Joint = z.infer<typeof jointSchema>;

/** What is logged: weight × reps, reps with optional added weight, or seconds (FR-2.15). */
export const exerciseTypeSchema = z.enum(['weight_reps', 'bodyweight_reps', 'timed']);
export type ExerciseType = z.infer<typeof exerciseTypeSchema>;

/** What makes it heavier (P2-D-5). */
export const loadTypeSchema = z.enum(['barbell', 'machine', 'dumbbell', 'bodyweight']);
export type LoadType = z.infer<typeof loadTypeSchema>;

export const templateLevelSchema = z.enum(['beginner', 'intermediate']);
export type TemplateLevel = z.infer<typeof templateLevelSchema>;

export const splitSchema = z.enum([
  'full_body',
  'upper_lower',
  'upper_lower_ppl',
  'push_pull_legs',
]);
export type Split = z.infer<typeof splitSchema>;

// ---- Suggested plan (section 3.2) --------------------------------------------------------

export interface PlanSuggestion {
  split: Split;
  daysPerWeek: number;
  equipment: Equipment;
  level: TemplateLevel;
  /** Fewer days than the user chose; the app says why in one line. */
  fewerDays: boolean;
}

/** FR-2.6: which template fits the gym answers. `daysPerWeek` is 2 to 6. */
export function suggestPlan(answers: {
  daysPerWeek: number;
  experience: Experience;
  equipment: Equipment;
}): PlanSuggestion {
  const { daysPerWeek: chosen, equipment } = answers;
  const level = answers.experience === 'beginner' ? 'beginner' : 'intermediate'; // P2-D-9
  const pick = (split: Split, daysPerWeek: number): PlanSuggestion => ({
    split,
    daysPerWeek,
    equipment,
    level,
    fewerDays: daysPerWeek < chosen,
  });

  if (chosen <= 3) return pick('full_body', chosen);
  if (chosen === 4 || equipment !== 'full_gym' || level === 'beginner')
    return pick('upper_lower', 4);
  return chosen === 5 ? pick('upper_lower_ppl', 5) : pick('push_pull_legs', 6);
}

const DEFAULT_WEEKDAYS: Record<number, readonly number[]> = {
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
};

/** Section 3.3: the weekdays proposed first. 1 = Monday ... 7 = Sunday. */
export function defaultWeekdays(daysPerWeek: number): readonly number[] {
  const weekdays = DEFAULT_WEEKDAYS[daysPerWeek];
  if (!weekdays) throw new Error(`No weekdays for ${daysPerWeek} days`);
  return weekdays;
}

/** The weekday of a "YYYY-MM-DD" date: 1 = Monday ... 7 = Sunday. */
export function weekdayOf(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

// ---- Weights in kg and lb (NFR-2.5) ------------------------------------------------------

const KG_PER_LB = 0.45359237; // exact, by definition

const roundTo = (value: number, decimals: number) => {
  const factor = 10 ** decimals;
  return Math.round(value * factor + 1e-6) / factor;
};

/** The number the user sees for a stored weight: 100 kg is 100 or 220.5 lb (P2-D-24). */
export function shownWeight(kg: number, units: UnitSystem): number {
  return units === 'metric' ? roundTo(kg, 2) : roundTo(kg / KG_PER_LB, 1);
}

/** The weight to store, in kg with 3 decimals, so it is shown as it was typed (P2-D-7). */
export function storedWeight(typed: number, units: UnitSystem): number {
  return roundTo(units === 'metric' ? typed : typed * KG_PER_LB, 3);
}

// ---- Volume and records (section 3.5) ----------------------------------------------------

/** What counts of a logged set. Either reps or seconds is set. */
export interface SetNumbers {
  weightKg: number | null;
  reps: number | null;
  seconds: number | null;
}

/** Total weight × reps in kg. Bodyweight sets only count their added weight (P2-D-23). */
export function volumeKg(sets: readonly SetNumbers[]): number {
  return roundTo(
    sets.reduce((sum, set) => sum + (set.weightKg ?? 0) * (set.reps ?? 0), 0),
    3,
  );
}

/**
 * Estimated one-rep max in kg (Epley), to 0.1 kg: 60 kg × 5 is 70. Null for sets it doesn't
 * work for: no weight, no reps, or more than 12 reps.
 */
export function oneRepMaxKg({ weightKg, reps }: SetNumbers): number | null {
  if (!weightKg || !reps || reps > 12) return null;
  return roundTo1Decimal(weightKg * (1 + reps / 30));
}

/** The best a user has done so far with one exercise. */
export interface Bests {
  oneRepMaxKg: number | null;
  heaviestKg: number | null;
  /** The most reps for each weight in kg; "0" is without added weight. */
  repsAt: Record<string, number>;
}

export function bestsOf(sets: readonly SetNumbers[]): Bests {
  const bests: Bests = { oneRepMaxKg: null, heaviestKg: null, repsAt: {} };
  for (const set of sets) {
    if (!set.reps) continue;
    const weight = set.weightKg ?? 0;
    const max = oneRepMaxKg(set);
    if (max !== null) bests.oneRepMaxKg = Math.max(bests.oneRepMaxKg ?? 0, max);
    if (weight > 0) bests.heaviestKg = Math.max(bests.heaviestKg ?? 0, weight);
    bests.repsAt[weight] = Math.max(bests.repsAt[weight] ?? 0, set.reps);
  }
  return bests;
}

export type PersonalRecord =
  | { kind: 'one_rep_max'; kg: number }
  | { kind: 'heaviest'; kg: number }
  | { kind: 'most_reps'; kg: number; reps: number };

/**
 * FR-2.23: what these sets of one exercise beat. Nothing is a record the first time, because
 * there is nothing to beat (P2-D-22).
 */
export function newRecords(before: Bests, sets: readonly SetNumbers[]): PersonalRecord[] {
  const now = bestsOf(sets);
  const records: PersonalRecord[] = [];
  if (before.oneRepMaxKg !== null && (now.oneRepMaxKg ?? 0) > before.oneRepMaxKg)
    records.push({ kind: 'one_rep_max', kg: now.oneRepMaxKg ?? 0 });
  if (before.heaviestKg !== null && (now.heaviestKg ?? 0) > before.heaviestKg)
    records.push({ kind: 'heaviest', kg: now.heaviestKg ?? 0 });
  for (const [weight, reps] of Object.entries(now.repsAt)) {
    const old = before.repsAt[weight];
    if (old !== undefined && reps > old)
      records.push({ kind: 'most_reps', kg: Number(weight), reps });
  }
  return records;
}

// ---- Progression hint (section 3.4) ------------------------------------------------------

export interface Prescription {
  sets: number;
  /** Seconds for timed exercises (P2-D-13). */
  repMin: number;
  repMax: number;
}

export type Hint =
  | { kind: 'add_weight'; step: number; units: UnitSystem } // "Try +2.5 kg"
  | { kind: 'next_dumbbells' }
  | { kind: 'more_reps_or_harder' } // bodyweight
  | { kind: 'longer_or_harder' } // timed
  | { kind: 'stay_or_drop' } // "Stay at this weight, or drop about 10%"
  | { kind: 'stay_or_easier' } // bodyweight and timed (P2-D-21)
  | { kind: 'one_more_rep' }
  | { kind: 'few_more_seconds' };

/**
 * FR-2.22: what to try next, from the last two sessions with this exercise. Null when it was
 * never done. The past sets are compared with the plan as it is now (P2-D-6).
 */
export function progressionHint(
  exercise: { type: ExerciseType; loadType: LoadType },
  plan: Prescription,
  last: readonly SetNumbers[],
  secondLast: readonly SetNumbers[],
  units: UnitSystem,
): Hint | null {
  const first = last[0];
  if (!first) return null;
  const timed = exercise.type === 'timed';
  const amount = (set: SetNumbers) => (timed ? set.seconds : set.reps) ?? 0;

  const reachedTop =
    last.length >= plan.sets && // P2-D-20
    last.every((set) => amount(set) >= plan.repMax && set.weightKg === first.weightKg);
  if (reachedTop) {
    if (timed) return { kind: 'longer_or_harder' };
    if (exercise.loadType === 'bodyweight') return { kind: 'more_reps_or_harder' };
    if (exercise.loadType === 'dumbbell') return { kind: 'next_dumbbells' };
    return { kind: 'add_weight', step: units === 'metric' ? 2.5 : 5, units };
  }

  const fellBelow = (sets: readonly SetNumbers[]) => sets.some((set) => amount(set) < plan.repMin);
  if (fellBelow(last) && fellBelow(secondLast)) {
    const weighted = !timed && exercise.loadType !== 'bodyweight';
    return { kind: weighted ? 'stay_or_drop' : 'stay_or_easier' };
  }
  return { kind: timed ? 'few_more_seconds' : 'one_more_rep' };
}
