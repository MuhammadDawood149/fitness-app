// Sets and weights as text, in the user's units.
import type { TFunction } from 'i18next';
import { progressionHint, shownWeight } from '@easyfit/shared';
import type { ExerciseProgress, Exercise, SetNumbers, UnitSystem } from '@easyfit/shared';
import type { WorkoutItem } from './workout';

export const unitText = (t: TFunction, units: UnitSystem) =>
  t(units === 'metric' ? 'gym.workout.kg' : 'gym.workout.lb');

/** "60 kg" */
export const weightText = (t: TFunction, kg: number, units: UnitSystem) =>
  t('gym.summary.weight', { weight: shownWeight(kg, units), unit: unitText(t, units) });

/** "60 kg × 10", "12" or "40 s" */
export function setText(t: TFunction, set: SetNumbers, units: UnitSystem): string {
  if (set.seconds !== null) return t('gym.seconds', { seconds: set.seconds });
  if (!set.weightKg) return String(set.reps);
  return `${weightText(t, set.weightKg, units)} × ${set.reps}`;
}

/** What to try this time (FR-2.22), or null if there are no earlier numbers. */
export function hintText(
  t: TFunction,
  exercise: Exercise,
  item: WorkoutItem,
  past: ExerciseProgress | undefined,
  units: UnitSystem,
): string | null {
  const hint = progressionHint(exercise, item, past?.last ?? [], past?.secondLast ?? [], units);
  if (!hint) return null;
  if (hint.kind === 'add_weight')
    return t('gym.hints.add_weight', { step: hint.step, unit: unitText(t, hint.units) });
  if (hint.kind === 'one_more_rep' && exercise.loadType === 'bodyweight')
    return t('gym.hints.one_more_rep_bodyweight');
  return t(`gym.hints.${hint.kind}`);
}
