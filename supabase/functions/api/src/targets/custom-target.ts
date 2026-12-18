// A calorie target the user types in themselves (FR-0.16).
// The same safety limits apply (SRS section 4 step 4), plus a 5,000 kcal maximum (D-9).
// Unlike calculated targets, a custom number is never quietly changed: it is accepted or refused.
import {
  MAX_TARGET_KCAL,
  MINIMUM_KCAL,
  calculateTdee,
  lowestLossKcal,
  macrosForKcal,
  type Macros,
  type TargetInput,
} from './targets.ts';

export const MAX_CUSTOM_KCAL = MAX_TARGET_KCAL;

/**
 * Why a custom target was refused. `limitKcal` is the number to show the user:
 * - BELOW_MINIMUM: the lowest allowed for their body type (T-8: 1,500 for male).
 * - TOO_FAR_BELOW_TDEE: more than 25% below their TDEE (rounded up to the next 10, D-20).
 * - ABOVE_MAXIMUM: above 5,000 kcal (D-9).
 */
export type CustomTargetRefusal = 'BELOW_MINIMUM' | 'TOO_FAR_BELOW_TDEE' | 'ABOVE_MAXIMUM';

export type CustomTargetResult =
  | ({ ok: true; kcal: number } & Macros)
  | { ok: false; code: CustomTargetRefusal; limitKcal: number };

export function checkCustomTarget(kcal: number, profile: TargetInput): CustomTargetResult {
  if (!Number.isInteger(kcal)) {
    throw new RangeError('A custom target must be a whole number of kcal');
  }

  if (kcal > MAX_CUSTOM_KCAL) {
    return { ok: false, code: 'ABOVE_MAXIMUM', limitKcal: MAX_CUSTOM_KCAL };
  }

  // Any number below TDEE is a loss, whatever goal the profile has, so the 25% cap applies.
  const minimum = MINIMUM_KCAL[profile.sex];
  const lowestLoss = lowestLossKcal(calculateTdee(profile));

  if (kcal < minimum || kcal < lowestLoss) {
    // If both limits are broken, show the higher one: it is the lowest number that will work.
    return lowestLoss > minimum
      ? { ok: false, code: 'TOO_FAR_BELOW_TDEE', limitKcal: lowestLoss }
      : { ok: false, code: 'BELOW_MINIMUM', limitKcal: minimum };
  }

  // D-9: macros come from the custom number, using the same section 4 rules.
  return { ok: true, kcal, ...macrosForKcal(kcal, profile) };
}
