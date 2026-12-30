// Starting a day of the plan (FR-2.11, FR-2.12): any day, whatever weekday it is.
import { router } from 'expo-router';
import type { Plan } from '@easyfit/shared';
import { setsOn } from '@easyfit/shared';
import { localToday } from '@/lib/dates';
import { useKnownExercises, useKnownPlan, useProgress } from './queries';
import { newWorkout } from './workout';
import { startWorkout, useWorkouts } from './workouts';

/** The day as it is done on this date: with fewer sets in a lighter week (P5-D-1). */
export const dayOn = (
  date: string,
  day: Plan['days'][number],
  plan: Pick<Plan, 'lightUntil'> | null,
): Plan['days'][number] => ({
  ...day,
  exercises: day.exercises.map((item) => ({ ...item, sets: setsOn(date, item.sets, plan) })),
});

/** Null while it isn't possible: another workout is going on, or something still loads. */
export function useStart(): ((day: Plan['days'][number]) => void) | null {
  const library = useKnownExercises();
  const plan = useKnownPlan() ?? null;
  const { lastSets } = useProgress();
  const { userId, ongoing } = useWorkouts();
  if (!library || !userId || ongoing) return null;
  return (day) => {
    const date = localToday();
    startWorkout(newWorkout(dayOn(date, day, plan), library, lastSets, date));
    router.push('/workout');
  };
}
