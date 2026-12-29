// What to do for an exercise, as text: "3 × 6–10 reps" or "3 × 20–40 seconds".
import type { TFunction } from 'i18next';
import type { Exercise, PlanExercise } from '@easyfit/shared';

export function prescriptionText(
  t: TFunction,
  { sets, repMin, repMax }: PlanExercise,
  type: Exercise['type'] | undefined,
): string {
  const range = repMin === repMax ? String(repMin) : t('gym.range', { min: repMin, max: repMax });
  return t(type === 'timed' ? 'gym.setsSeconds' : 'gym.setsReps', { sets, range });
}
