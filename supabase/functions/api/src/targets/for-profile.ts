// Glue between saved answers and the section 4 formula: used by every route that saves or shows
// a target.
import { ageOn, type Target } from '@easyfit/shared';
import type { ProfileRow, TargetRow } from '../deps.ts';
import { calculateTargets, type TargetInput, type Targets } from './targets.ts';

export type FormulaFields = Pick<
  ProfileRow,
  'sex' | 'dateOfBirth' | 'heightCm' | 'activityLevel' | 'goal' | 'pace'
>;

/** The formula inputs, or null while an answer is still missing (during onboarding). */
export function formulaInput(
  profile: FormulaFields,
  weightKg: number | null,
  today: string,
): TargetInput | null {
  const { heightCm, activityLevel, goal, pace } = profile;
  if (heightCm === null || activityLevel === null || goal === null || weightKg === null) {
    return null;
  }
  if (goal !== 'maintain' && pace === null) return null;
  return {
    sex: profile.sex,
    ageYears: ageOn(profile.dateOfBirth, today),
    heightCm,
    weightKg,
    activityLevel,
    goal,
    pace: goal === 'maintain' ? undefined : (pace ?? undefined),
  };
}

/** A daily_targets row for calculated targets, valid from today (D-12). */
export function calculatedRow(targets: Targets, today: string): TargetRow {
  return {
    validFrom: today,
    kcal: targets.kcal,
    proteinG: targets.proteinG,
    carbsG: targets.carbsG,
    fatG: targets.fatG,
    isCustom: false,
    formulaVersion: targets.formulaVersion,
  };
}

/**
 * A saved row as the app sees it. For a calculated row, the limit that applied is worked out
 * again from the current answers (it isn't stored); it is only shown if the numbers still match.
 */
export function targetView(
  row: TargetRow,
  profile: FormulaFields,
  weightKg: number | null,
  today: string,
): Target {
  let limitApplied: Target['limitApplied'] = null;
  if (!row.isCustom) {
    const input = formulaInput(profile, weightKg, today);
    const fresh = input ? calculateTargets(input) : null;
    if (fresh && fresh.kcal === row.kcal) limitApplied = fresh.limitApplied;
  }
  return {
    validFrom: row.validFrom,
    kcal: row.kcal,
    proteinG: row.proteinG,
    carbsG: row.carbsG,
    fatG: row.fatG,
    isCustom: row.isCustom,
    limitApplied,
    lessPrecise: profile.sex === 'prefer_not_to_say',
  };
}
