// The numbers from earlier workouts, also counting the ones the backend doesn't have yet. So the
// next workout has them without internet (FR-2.13, FR-2.22, FR-2.23).
import { addDays, bestsOf, newRecords, weekdayOf } from '@easyfit/shared';
import type { ExerciseProgress, PersonalRecord, Plan, SetNumbers, Workout } from '@easyfit/shared';
import { localToday } from '@/lib/dates';

type Bests = ExerciseProgress['bests'];

function setsByExercise(workout: Workout): Map<string, SetNumbers[]> {
  const found = new Map<string, SetNumbers[]>();
  for (const { exerciseId, weightKg, reps, seconds } of workout.sets)
    found.set(exerciseId, [...(found.get(exerciseId) ?? []), { weightKg, reps, seconds }]);
  return found;
}

const higher = (a: number | null, b: number | null) =>
  a === null || b === null ? (a ?? b) : Math.max(a, b);

function mergeBests(a: Bests, b: Bests): Bests {
  const repsAt = { ...a.repsAt };
  for (const [weight, reps] of Object.entries(b.repsAt))
    repsAt[weight] = Math.max(repsAt[weight] ?? 0, reps);
  return {
    oneRepMaxKg: higher(a.oneRepMaxKg, b.oneRepMaxKg),
    heaviestKg: higher(a.heaviestKg, b.heaviestKg),
    repsAt,
  };
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const numbersOf = (sets: readonly SetNumbers[]) =>
  sets.map(({ weightKg, reps, seconds }) => [weightKg, reps, seconds]);

/** The progress after this workout. If it was counted already, nothing changes. */
export function progressWith(
  progress: readonly ExerciseProgress[],
  workout: Workout,
): ExerciseProgress[] {
  const next = new Map(progress.map((item) => [item.exerciseId, item]));
  for (const [exerciseId, sets] of setsByExercise(workout)) {
    const old = next.get(exerciseId);
    if (old && old.lastDate === workout.date && same(numbersOf(old.last), numbersOf(sets)))
      continue;
    next.set(exerciseId, {
      exerciseId,
      lastDate: workout.date,
      last: sets,
      secondLast: old?.last ?? [],
      bests: old ? mergeBests(old.bests, bestsOf(sets)) : bestsOf(sets),
    });
  }
  return [...next.values()];
}

export type ExerciseRecord = { exerciseId: string; record: PersonalRecord };

/** What this workout beat, compared with the progress before it. */
export function recordsOf(before: readonly ExerciseProgress[], workout: Workout): ExerciseRecord[] {
  return [...setsByExercise(workout)].flatMap(([exerciseId, sets]) => {
    const old = before.find((item) => item.exerciseId === exerciseId);
    return old ? newRecords(old.bests, sets).map((record) => ({ exerciseId, record })) : [];
  });
}

/** The Monday of the week of this date. */
export const mondayOf = (date: string) => addDays(date, 1 - weekdayOf(date));

export type Week = { workouts: readonly Workout[]; complete: boolean };
export type DayState = 'done' | 'missed' | 'open';

/**
 * How a day of the plan went this week (section 6). It is done if it was done on any day of the
 * week. Days from before the plan existed are never missed.
 */
export function dayState(
  day: Plan['days'][number],
  plan: Plan,
  week: Week,
  today: string,
): DayState {
  const monday = mondayOf(today);
  if (week.workouts.some((w) => w.planDayId === day.id && w.date >= monday)) return 'done';
  if (day.weekday === null || !week.complete) return 'open';
  const date = addDays(monday, day.weekday - 1);
  return date < today && date >= localToday(new Date(plan.createdAt)) ? 'missed' : 'open';
}
