// Choosing an exercise for a day of the plan that is being edited: a new one, or one in place of
// another ("swap"). The day and place are in the screen's address.
import { useLocalSearchParams } from 'expo-router';
import type { Exercise } from '@easyfit/shared';
import { changeDraft, useDraft } from './draft';
import { newPlanExercise, replaceAt, swapExercise } from './plan';
import { useExercises } from './queries';

export function usePick() {
  const params = useLocalSearchParams<{ day?: string; at?: string }>();
  const draft = useDraft();
  const { byId } = useExercises();
  const dayIndex = Number(params.day);
  const day = params.day === undefined ? undefined : draft?.days[dayIndex];
  const at = Number(params.at);
  const old = params.at === undefined ? undefined : day?.exercises[at];
  const oldExercise = old && byId.get(old.exerciseId);

  function pick(next: Exercise) {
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

  return {
    /** For the next screen's address. */
    params,
    /** Null when the library was opened only to look around. */
    pick: day ? pick : null,
    /** The exercise to swap. */
    swapping: oldExercise ?? null,
  };
}
