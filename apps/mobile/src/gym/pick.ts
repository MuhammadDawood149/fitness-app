// Choosing an exercise for a day of the plan that is being edited, or for the workout that is going
// on: a new one, or one in place of another ("swap"). The place is in the screen's address.
import { useLocalSearchParams } from 'expo-router';
import type { Exercise } from '@easyfit/shared';
import { changeDraft, useDraft } from './draft';
import { newPlanExercise, replaceAt, swapExercise } from './plan';
import { useExercises, useProgress } from './queries';
import { addItem, swapItem } from './workout';
import { changeWorkout, useWorkouts } from './workouts';

export function usePick() {
  const params = useLocalSearchParams<{ day?: string; workout?: string; at?: string }>();
  const draft = useDraft();
  const { byId } = useExercises();
  const { ongoing } = useWorkouts();
  const { lastSets } = useProgress();
  const dayIndex = Number(params.day);
  const day = params.day === undefined ? undefined : draft?.days[dayIndex];
  const at = Number(params.at);
  const workout = params.workout === undefined ? null : ongoing;
  const list = workout?.items ?? day?.exercises;
  const old = params.at === undefined ? undefined : list?.[at];
  const oldExercise = old && byId.get(old.exerciseId);

  const pickForWorkout = (next: Exercise) =>
    changeWorkout((now) =>
      old ? swapItem(now, at, next, lastSets) : addItem(now, next, lastSets),
    );

  function pickForPlan(next: Exercise) {
    changeDraft(({ days }) => ({
      days: days.map((other, i) => {
        if (i !== dayIndex) return other;
        const exercises = old
          ? replaceAt(other.exercises, at, swapExercise(old, oldExercise?.type, next))
          : [...other.exercises, newPlanExercise(next)];
        return { ...other, exercises };
      }),
    }));
  }

  let pick: ((next: Exercise) => void) | null = null;
  if (day) pick = pickForPlan;
  if (workout) pick = pickForWorkout;

  return {
    /** For the next screen's address. */
    params,
    /** Null when the library was opened only to look around. */
    pick,
    /** The exercise to swap. */
    swapping: oldExercise ?? null,
  };
}
