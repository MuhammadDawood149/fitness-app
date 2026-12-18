// Daily calorie and macro targets (SRS section 4, FR-0.15).
// Pure functions: no database, no network, no clock. Same input -> same output.
import type { ActivityLevel, Goal, Pace, Sex } from '@easyfit/shared';

/** Stored with every daily_targets row, so old rows can be explained if the formula changes. */
export const FORMULA_VERSION = 1;

// ---- Section 4 tables --------------------------------------------------------------

/** Step 1: the last number in the Mifflin-St Jeor formula. */
const BMR_SEX_CONSTANT: Record<Sex, number> = {
  male: 5,
  female: -161,
  prefer_not_to_say: -78, // average of the two
};

/** Step 2: TDEE = BMR x activity factor. */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  very_active: 1.725,
  extra_active: 1.9,
};

/** Step 3: daily kcal change per pace (about 7,700 kcal per kg). */
const PACE_KCAL_PER_DAY: Record<Pace, number> = {
  slow: 275, // 0.25 kg a week
  steady: 550, // 0.5 kg a week
};

/** Step 4: calories never go below these. */
export const MINIMUM_KCAL: Record<Sex, number> = {
  male: 1500,
  female: 1200,
  prefer_not_to_say: 1350,
};

/** Every target, calculated or custom, is within this range. The database checks it too (D-32). */
export const MIN_TARGET_KCAL = 1200;
export const MAX_TARGET_KCAL = 5000;

/** Step 4: a loss target never goes more than 25% below TDEE. */
const MAX_LOSS_SHARE_OF_TDEE = 0.25;

/** Step 5: protein grams per kg of (adjusted) body weight. */
const PROTEIN_G_PER_KG: Record<Goal, number> = {
  lose: 2.0,
  maintain: 1.6,
  gain: 1.8,
};

const FAT_SHARE_OF_KCAL = 0.25;
const FAT_MIN_G_PER_KG = 0.6;
const BMI_ADJUST_ABOVE = 30;
const BMI_REFERENCE = 25;

const KCAL_PER_G_PROTEIN = 4;
const KCAL_PER_G_CARBS = 4;
const KCAL_PER_G_FAT = 9;

// ---- Types -------------------------------------------------------------------------

export interface TargetInput {
  sex: Sex;
  ageYears: number;
  heightCm: number;
  weightKg: number;
  activityLevel: ActivityLevel;
  goal: Goal;
  /** Needed for lose and gain; ignored for maintain. */
  pace?: Pace | undefined;
}

/**
 * Which safety limit decided the calorie number, so the app can say so in plain words.
 * - LOSS_CAP: the loss was limited to 25% below TDEE (D-20: rounded up).
 * - MINIMUM: raised to the minimum for this body type.
 * - TDEE_CAP: the minimum was above TDEE, so a loss target was capped at TDEE (D-6: rounded down).
 * - NO_SAFE_LOSS: TDEE is under 1,200, so no safe loss target exists. The target is 1,200 and the
 *   app suggests talking to a doctor (D-6, D-32).
 * - MAXIMUM: lowered to 5,000 kcal (D-32).
 */
export type LimitApplied = 'LOSS_CAP' | 'MINIMUM' | 'TDEE_CAP' | 'NO_SAFE_LOSS' | 'MAXIMUM';

export interface Macros {
  proteinG: number;
  fatG: number;
  carbsG: number;
}

export interface Targets extends Macros {
  kcal: number;
  /** The number before any limit or rounding, and the two steps behind it (for tests and display). */
  bmr: number;
  tdee: number;
  limitApplied: LimitApplied | null;
  /** True for "prefer not to say": the targets screen notes they may be slightly less precise. */
  lessPrecise: boolean;
  formulaVersion: number;
}

// ---- Rounding helpers ----------------------------------------------------------------

// Tiny floating-point errors (e.g. 1500.0000000002) must not push a value up a whole step.
function clean(value: number): number {
  return Math.round(value * 1e6) / 1e6;
}

const roundToNearest10 = (kcal: number) => Math.round(clean(kcal) / 10) * 10;
const roundUpTo10 = (kcal: number) => Math.ceil(clean(kcal) / 10) * 10;
const roundDownTo10 = (kcal: number) => Math.floor(clean(kcal) / 10) * 10;

// ---- Steps 1 and 2 -------------------------------------------------------------------

export function calculateBmr(
  input: Pick<TargetInput, 'sex' | 'ageYears' | 'heightCm' | 'weightKg'>,
) {
  return (
    10 * input.weightKg + 6.25 * input.heightCm - 5 * input.ageYears + BMR_SEX_CONSTANT[input.sex]
  );
}

export function calculateTdee(input: TargetInput): number {
  return calculateBmr(input) * ACTIVITY_FACTORS[input.activityLevel];
}

/** Step 4, loss cap: the lowest a loss target may go, rounded up (D-20). */
export function lowestLossKcal(tdee: number): number {
  return roundUpTo10(tdee * (1 - MAX_LOSS_SHARE_OF_TDEE));
}

// ---- Step 5: macros --------------------------------------------------------------------

/**
 * The weight used for protein and the fat floor: real weight, or the weight at BMI 25
 * when BMI is over 30, so protein is not set unrealistically high (D-7).
 */
export function macroWeightKg(weightKg: number, heightCm: number): number {
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  return bmi > BMI_ADJUST_ABOVE ? BMI_REFERENCE * heightM * heightM : weightKg;
}

/**
 * Protein, fat and carbs for a calorie target. Used for calculated and custom targets (D-9).
 * Carbs use the unrounded protein and fat kcal; grams are rounded only at the end (D-21).
 */
export function macrosForKcal(
  kcal: number,
  body: Pick<TargetInput, 'weightKg' | 'heightCm' | 'goal'>,
): Macros {
  const weight = macroWeightKg(body.weightKg, body.heightCm);

  const proteinG = PROTEIN_G_PER_KG[body.goal] * weight;
  const fatG = Math.max((kcal * FAT_SHARE_OF_KCAL) / KCAL_PER_G_FAT, FAT_MIN_G_PER_KG * weight);
  const carbsKcal = kcal - proteinG * KCAL_PER_G_PROTEIN - fatG * KCAL_PER_G_FAT;
  const carbsG = Math.max(0, carbsKcal / KCAL_PER_G_CARBS); // never below 0 (D-7)

  return {
    proteinG: Math.round(clean(proteinG)),
    fatG: Math.round(clean(fatG)),
    carbsG: Math.round(clean(carbsG)),
  };
}

// ---- The whole calculation ---------------------------------------------------------------

/** SRS section 4, steps 1 to 5. */
export function calculateTargets(input: TargetInput): Targets {
  if (input.goal !== 'maintain' && !input.pace) {
    throw new Error(`A pace is needed when the goal is "${input.goal}"`);
  }

  // Steps 1-3
  const bmr = calculateBmr(input);
  const tdee = bmr * ACTIVITY_FACTORS[input.activityLevel];
  const change = input.pace ? PACE_KCAL_PER_DAY[input.pace] : 0;
  const goalKcal =
    input.goal === 'lose' ? tdee - change : input.goal === 'gain' ? tdee + change : tdee;

  // Step 4: safety limits, in order. The last one that changes the number is reported.
  let kcal = roundToNearest10(goalKcal);
  let limitApplied: LimitApplied | null = null;

  if (input.goal === 'lose') {
    const lowest = lowestLossKcal(tdee);
    if (kcal < lowest) {
      kcal = lowest;
      limitApplied = 'LOSS_CAP';
    }
  }

  const minimum = MINIMUM_KCAL[input.sex];
  if (kcal < minimum) {
    kcal = minimum;
    limitApplied = 'MINIMUM';
  }

  // D-6: a loss target is never above TDEE, even if the minimum is...
  if (input.goal === 'lose' && kcal > tdee) {
    if (tdee < MIN_TARGET_KCAL) {
      // ...unless TDEE is under 1,200: no target is both safe and a loss.
      kcal = MIN_TARGET_KCAL;
      limitApplied = 'NO_SAFE_LOSS';
    } else {
      kcal = roundDownTo10(tdee); // D-22: at least 1,200, since TDEE is
      limitApplied = 'TDEE_CAP';
    }
  }

  // D-32: never above 5,000, whatever the goal.
  if (kcal > MAX_TARGET_KCAL) {
    kcal = MAX_TARGET_KCAL;
    limitApplied = 'MAXIMUM';
  }

  // Step 5
  return {
    kcal,
    ...macrosForKcal(kcal, input),
    bmr,
    tdee,
    limitApplied,
    lessPrecise: input.sex === 'prefer_not_to_say',
    formulaVersion: FORMULA_VERSION,
  };
}
