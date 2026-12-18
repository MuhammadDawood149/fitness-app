// Unit tests for SRS section 4: one test per table row, plus the worked example (T-6),
// T-7, and the decisions D-6, D-7, D-20, D-21, D-22 and D-32.
import { describe, expect, it } from 'vitest';
import {
  FORMULA_VERSION,
  calculateBmr,
  calculateTargets,
  macroWeightKg,
  macrosForKcal,
  type TargetInput,
} from './targets.ts';

/** The worked example: male, 22 years, 175 cm, 80 kg, moderately active, lose steady. */
const workedExample: TargetInput = {
  sex: 'male',
  ageYears: 22,
  heightCm: 175,
  weightKg: 80,
  activityLevel: 'moderate',
  goal: 'lose',
  pace: 'steady',
};

describe('T-6: the worked example (NFR-0.7)', () => {
  const result = calculateTargets(workedExample);

  it('matches every step of the SRS table', () => {
    expect(result.bmr).toBe(1788.75); // 800 + 1,093.75 - 110 + 5
    expect(result.tdee).toBeCloseTo(2772.56, 2); // 1,788.75 x 1.55
    expect(result.kcal).toBe(2220); // 2,222.6 rounds to 2,220
    expect(result.proteinG).toBe(160); // 2.0 x 80
    expect(result.fatG).toBe(62); // 555 kcal / 9
    expect(result.carbsG).toBe(256); // (2,220 - 640 - 555) / 4
  });

  it('passes all limits and records the formula version', () => {
    expect(result.limitApplied).toBeNull();
    expect(result.lessPrecise).toBe(false);
    expect(result.formulaVersion).toBe(FORMULA_VERSION);
  });
});

describe('step 1: BMR, one row per body type', () => {
  it.each([
    ['male', 1788.75], // ... + 5
    ['female', 1622.75], // ... - 161
    ['prefer_not_to_say', 1705.75], // ... - 78
  ] as const)('%s', (sex, expected) => {
    expect(calculateBmr({ ...workedExample, sex })).toBe(expected);
  });

  it('marks "prefer not to say" as less precise', () => {
    expect(calculateTargets({ ...workedExample, sex: 'prefer_not_to_say' }).lessPrecise).toBe(true);
  });
});

describe('step 2: TDEE, one row per activity level (maintain, BMR 1,788.75)', () => {
  it.each([
    ['sedentary', 2146.5, 2150], // x 1.2
    ['light', 2459.53125, 2460], // x 1.375
    ['moderate', 2772.5625, 2770], // x 1.55
    ['very_active', 3085.59375, 3090], // x 1.725
    ['extra_active', 3398.625, 3400], // x 1.9
  ] as const)('%s', (activityLevel, tdee, kcal) => {
    const result = calculateTargets({ ...workedExample, activityLevel, goal: 'maintain' });
    expect(result.tdee).toBeCloseTo(tdee, 6);
    expect(result.kcal).toBe(kcal);
  });
});

describe('step 3: goal adjustment, one row per goal and pace (TDEE 2,772.56)', () => {
  it.each([
    ['lose', 'slow', 2500], // - 275 = 2,497.6
    ['lose', 'steady', 2220], // - 550 = 2,222.6
    ['maintain', undefined, 2770], // 2,772.6
    ['gain', 'slow', 3050], // + 275 = 3,047.6
    ['gain', 'steady', 3320], // + 550 = 3,322.6
  ] as const)('%s %s', (goal, pace, kcal) => {
    const result = calculateTargets({ ...workedExample, goal, pace });
    expect(result.kcal).toBe(kcal);
    expect(result.limitApplied).toBeNull();
  });

  it('needs a pace for lose and gain', () => {
    expect(() => calculateTargets({ ...workedExample, pace: undefined })).toThrow('pace');
  });
});

describe('step 4: minimum calories, one row per body type', () => {
  it('male: 1,500', () => {
    // BMR 1,305, TDEE 1,566, goal 1,016 -> raised to 1,500
    const result = calculateTargets({
      sex: 'male',
      ageYears: 60,
      heightCm: 160,
      weightKg: 60,
      activityLevel: 'sedentary',
      goal: 'lose',
      pace: 'steady',
    });
    expect(result.kcal).toBe(1500);
    expect(result.limitApplied).toBe('MINIMUM');
  });

  it('female: 1,200 (T-7, with the minimum-applied note)', () => {
    // BMR 1,107.75, TDEE 1,329.3, goal 779.3 -> raised to 1,200
    const result = calculateTargets({
      sex: 'female',
      ageYears: 30,
      heightCm: 155,
      weightKg: 45,
      activityLevel: 'sedentary',
      goal: 'lose',
      pace: 'steady',
    });
    expect(result.kcal).toBe(1200);
    expect(result.limitApplied).toBe('MINIMUM');
    expect(result.proteinG).toBe(90); // 2.0 x 45
    expect(result.fatG).toBe(33); // 300 kcal / 9 = 33.3 (above the 27 g floor)
    expect(result.carbsG).toBe(135); // (1,200 - 360 - 300) / 4
  });

  it('prefer not to say: 1,350', () => {
    // BMR 1,222, TDEE 1,466.4, goal 916.4 -> raised to 1,350
    const result = calculateTargets({
      sex: 'prefer_not_to_say',
      ageYears: 60,
      heightCm: 160,
      weightKg: 60,
      activityLevel: 'sedentary',
      goal: 'lose',
      pace: 'steady',
    });
    expect(result.kcal).toBe(1350);
    expect(result.limitApplied).toBe('MINIMUM');
  });
});

describe('step 4: a loss is never more than 25% below TDEE', () => {
  it('male: rounds UP to the next 10 (D-20)', () => {
    // BMR 1,692.5, TDEE 2,031, goal 1,481; 75% of TDEE = 1,523.25.
    // Nearest 10 would be 1,520 (below the cap), so it rounds up to 1,530.
    const result = calculateTargets({
      sex: 'male',
      ageYears: 30,
      heightCm: 174,
      weightKg: 75,
      activityLevel: 'sedentary',
      goal: 'lose',
      pace: 'steady',
    });
    expect(result.kcal).toBe(1530);
    expect(result.limitApplied).toBe('LOSS_CAP');
  });

  it('female', () => {
    // BMR 1,622.75, TDEE 1,947.3, goal 1,397.3; 75% of TDEE = 1,460.5 -> 1,470
    const result = calculateTargets({
      ...workedExample,
      sex: 'female',
      activityLevel: 'sedentary',
    });
    expect(result.kcal).toBe(1470);
    expect(result.limitApplied).toBe('LOSS_CAP');
  });
});

describe('D-6: a loss target is never above TDEE', () => {
  const tiny: TargetInput = {
    sex: 'female',
    ageYears: 16,
    heightCm: 121,
    weightKg: 30,
    activityLevel: 'sedentary',
    goal: 'lose',
    pace: 'slow',
  };

  it('caps at TDEE, rounded DOWN, when the minimum is above TDEE (D-22)', () => {
    // Male, 50 kg, 160 cm, 60 years: BMR 1,205, TDEE 1,446. The 1,500 minimum is above TDEE.
    // Nearest 10 would be 1,450 (above TDEE), so it rounds down to 1,440.
    const result = calculateTargets({
      sex: 'male',
      ageYears: 60,
      heightCm: 160,
      weightKg: 50,
      activityLevel: 'sedentary',
      goal: 'lose',
      pace: 'slow',
    });
    expect(result.kcal).toBe(1440);
    expect(result.limitApplied).toBe('TDEE_CAP');
  });

  it('gives 1,200 and no safe loss when TDEE is under 1,200 (D-32)', () => {
    // BMR 815.25, TDEE 978.3: a loss target would have to be under 1,200.
    const result = calculateTargets(tiny);
    expect(result.kcal).toBe(1200);
    expect(result.limitApplied).toBe('NO_SAFE_LOSS');
  });

  it('switches at TDEE 1,200: just under is no safe loss, just over is the minimum', () => {
    // 48.4 kg: BMR 999.25, TDEE 1,199.1. 48.5 kg: BMR 1,000.25, TDEE 1,200.3.
    const under = calculateTargets({ ...tiny, weightKg: 48.4 });
    expect(under.kcal).toBe(1200);
    expect(under.limitApplied).toBe('NO_SAFE_LOSS');

    const over = calculateTargets({ ...tiny, weightKg: 48.5 });
    expect(over.kcal).toBe(1200);
    expect(over.limitApplied).toBe('MINIMUM');
  });

  it('does not apply to maintain: the minimum still wins', () => {
    const result = calculateTargets({ ...tiny, goal: 'maintain', pace: undefined });
    expect(result.kcal).toBe(1200);
    expect(result.limitApplied).toBe('MINIMUM');
  });
});

describe('D-32: a calculated target is never above 5,000', () => {
  // 300 kg, 230 cm, 16 years, extremely active: BMR 4,362.5, TDEE 8,288.75.
  const huge: TargetInput = {
    sex: 'male',
    ageYears: 16,
    heightCm: 230,
    weightKg: 300,
    activityLevel: 'extra_active',
    goal: 'gain',
    pace: 'steady',
  };

  it('caps a gain target at 5,000, with macros from 5,000', () => {
    // Protein and the fat floor use the BMI-25 weight, 132.25 kg (D-7).
    // Protein 1.8 x 132.25 = 238.05 g, fat 5,000 x 25% / 9 = 138.9 g, carbs the rest.
    expect(calculateTargets(huge)).toMatchObject({
      kcal: 5000,
      proteinG: 238,
      fatG: 139,
      carbsG: 699,
      limitApplied: 'MAXIMUM',
    });
  });

  it('caps a loss target at 5,000 too', () => {
    const result = calculateTargets({ ...huge, goal: 'lose' });
    expect(result.kcal).toBe(5000);
    expect(result.limitApplied).toBe('MAXIMUM');
  });
});

describe('step 5: protein, one row per goal (80 kg)', () => {
  it.each([
    ['lose', 'steady', 160], // 2.0 x 80
    ['maintain', undefined, 128], // 1.6 x 80
    ['gain', 'steady', 144], // 1.8 x 80
  ] as const)('%s', (goal, pace, proteinG) => {
    expect(calculateTargets({ ...workedExample, goal, pace }).proteinG).toBe(proteinG);
  });
});

describe('step 5: BMI over 30 uses the weight at BMI 25 (D-7)', () => {
  it('uses 76.6 kg instead of 120 kg at 175 cm', () => {
    expect(macroWeightKg(120, 175)).toBeCloseTo(76.5625, 6); // 25 x 1.75 x 1.75
    // 2.0 x 76.5625 = 153.1 g, not 2.0 x 120 = 240 g
    expect(calculateTargets({ ...workedExample, weightKg: 120 }).proteinG).toBe(153);
  });

  it('does not adjust at exactly BMI 30', () => {
    expect(macroWeightKg(91.875, 175)).toBe(91.875); // 30 x 1.75 x 1.75
  });
});

describe('step 5: fat', () => {
  it('is 25% of calories when that is above the floor', () => {
    expect(macrosForKcal(2220, workedExample).fatG).toBe(62);
  });

  it('never goes under 0.6 g per kg', () => {
    // 25% of 1,500 = 41.7 g, but 0.6 x 80 = 48 g
    expect(macrosForKcal(1500, { ...workedExample, goal: 'maintain' }).fatG).toBe(48);
  });

  it('uses the BMI-25 weight for the floor too (D-7)', () => {
    // 0.6 x 76.5625 = 45.9 g, not 0.6 x 120 = 72 g
    expect(macrosForKcal(1500, { ...workedExample, weightKg: 120 }).fatG).toBe(46);
  });
});

describe('step 5: carbs', () => {
  it('are the calories left over, from unrounded protein and fat kcal (D-21)', () => {
    // 79.7 kg: protein 159.4 g (637.6 kcal), fat 625 kcal.
    // Unrounded (D-21): (2,500 - 637.6 - 625) / 4 = 309.35 -> 309 g
    // Rounding protein first would give (2,500 - 636 - 625) / 4 = 309.75 -> 310 g
    const macros = macrosForKcal(2500, { ...workedExample, weightKg: 79.7 });
    expect(macros).toEqual({ proteinG: 159, fatG: 69, carbsG: 309 });
  });

  it('never go below 0 (D-7)', () => {
    // 300 kg at 230 cm: protein 264.5 g (1,058 kcal) + fat 79.4 g (714 kcal) > 1,500 kcal
    const macros = macrosForKcal(1500, { weightKg: 300, heightCm: 230, goal: 'lose' });
    expect(macros.carbsG).toBe(0);
  });
});
