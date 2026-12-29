// Changing a plan on the phone, before it is saved (FR-2.8, FR-2.10). Every function gives back
// a new list and leaves the old one as it was.
import type {
  Equipment,
  Exercise,
  Muscle,
  PlanExercise,
  PlanRequest,
  Template,
} from '@easyfit/shared';

export type DraftDay = PlanRequest['days'][number];

export const MAX_DAYS = 7;
export const MAX_EXERCISES = 30;

/** Moves one item up (-1) or down (1). At the end of the list nothing changes. */
export function move<T>(list: readonly T[], index: number, step: -1 | 1): T[] {
  const next = [...list];
  const item = next[index];
  const other = next[index + step];
  if (item === undefined || other === undefined) return next;
  next[index] = other;
  next[index + step] = item;
  return next;
}

export const replaceAt = <T>(list: readonly T[], index: number, item: T): T[] =>
  list.map((old, i) => (i === index ? item : old));

export const removeAt = <T>(list: readonly T[], index: number): T[] =>
  list.filter((_, i) => i !== index);

/**
 * Gives a day a weekday. A weekday holds only one workout, so a day that already had it gets this
 * day's old weekday: the two swap.
 */
export function setWeekday<T extends { weekday: number | null }>(
  days: readonly T[],
  index: number,
  weekday: number | null,
): T[] {
  const old = days[index]?.weekday ?? null;
  return days.map((day, i) => {
    if (i === index) return { ...day, weekday };
    return weekday !== null && day.weekday === weekday ? { ...day, weekday: old } : day;
  });
}

/** Sets, reps and rest for an exercise that is added: those of the smaller exercises (3.1). */
export function newPlanExercise({ id, type }: Exercise): PlanExercise {
  const range = type === 'timed' ? { repMin: 20, repMax: 40 } : { repMin: 10, repMax: 15 };
  return { exerciseId: id, sets: 3, ...range, restSeconds: 90 };
}

/** The new exercise takes over sets, reps and rest, unless one counts reps and one seconds. */
export function swapExercise(
  old: PlanExercise,
  oldType: Exercise['type'] | undefined,
  next: Exercise,
): PlanExercise {
  if ((oldType === 'timed') !== (next.type === 'timed')) return newPlanExercise(next);
  return { ...old, exerciseId: next.id };
}

/** Changes the lowest or highest reps. The other one moves along, so the range stays possible. */
export function setReps(exercise: PlanExercise, change: { repMin: number } | { repMax: number }) {
  const next = { ...exercise, ...change };
  return 'repMin' in change
    ? { ...next, repMax: Math.max(next.repMax, change.repMin) }
    : { ...next, repMin: Math.min(next.repMin, change.repMax) };
}

export type ExerciseFilter = { text: string; muscle: Muscle | null; equipment: Equipment | null };

/**
 * The exercises that fit the search (FR-2.2). Every typed word must be in the name. `muscle` is
 * the main muscle. Exercises that aren't offered any more are left out.
 */
export function findExercises(exercises: readonly Exercise[], filter: ExerciseFilter): Exercise[] {
  const words = filter.text.toLowerCase().split(/\s+/).filter(Boolean);
  return exercises.filter(
    (exercise) =>
      !exercise.isHidden &&
      (filter.muscle === null || exercise.primaryMuscle === filter.muscle) &&
      (filter.equipment === null || exercise.equipmentLevels.includes(filter.equipment)) &&
      words.every((word) => exercise.name.toLowerCase().includes(word)),
  );
}

/** The most days a template has for this equipment, up to the days the user wants (P2-D-3). */
export function closestDays(
  templates: readonly Template[],
  equipment: Equipment | null,
  wanted: number,
): number {
  const days = templates
    .filter((template) => equipment === null || template.equipment === equipment)
    .map((template) => template.daysPerWeek)
    .filter((count) => count <= wanted);
  return days.length > 0 ? Math.max(...days) : wanted;
}
