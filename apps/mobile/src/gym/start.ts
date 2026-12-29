// Starting a day of the plan (FR-2.11, FR-2.12): any day, whatever weekday it is.
import { router } from 'expo-router';
import type { Plan } from '@easyfit/shared';
import { localToday } from '@/lib/dates';
import { useKnownExercises, useProgress } from './queries';
import { newWorkout } from './workout';
import { startWorkout, useWorkouts } from './workouts';

/** Null while it isn't possible: another workout is going on, or something still loads. */
export function useStart(): ((day: Plan['days'][number]) => void) | null {
  const library = useKnownExercises();
  const { lastSets } = useProgress();
  const { userId, ongoing } = useWorkouts();
  if (!library || !userId || ongoing) return null;
  return (day) => {
    startWorkout(newWorkout(day, library, lastSets, localToday()));
    router.push('/workout');
  };
}
