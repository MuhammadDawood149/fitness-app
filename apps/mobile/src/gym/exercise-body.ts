// What the 3D body shows for an exercise. Only the four lifts it can do correctly are shown: a
// similar movement would teach the wrong form. For all others it just stands there.
import type { Exercise } from '@easyfit/shared';
import type { BodyWish } from '@/body/stage';
import type { PoseName } from '@/body/poses';

const LIFTS: Record<string, { pose: PoseName; turn: number }> = {
  'Barbell overhead press': { pose: 'press', turn: -0.12 },
  'Barbell back squat': { pose: 'squat', turn: -0.75 },
  'Barbell curl': { pose: 'curl', turn: -0.55 },
  Deadlift: { pose: 'deadlift', turn: -0.85 },
};
const EMPTY_BAR_KG = 20;

/** Next to the title; the sheet starts at 296. */
const PLACE = { x: 292, feetY: 288, size: 118 };

export function bodyFor(exercise: Exercise | undefined, barKg: number | null): BodyWish {
  const lift = exercise && !exercise.isCustom ? LIFTS[exercise.name] : undefined;
  if (!lift) return { x: 312, feetY: 712, size: 320, turn: -0.42 };
  return { ...PLACE, ...lift, amount: 'loop', barKg: barKg ?? EMPTY_BAR_KG };
}
