import { describe, expect, it } from 'vitest';
import { checkCustomTarget } from './custom-target.ts';
import type { TargetInput } from './targets.ts';

/** The SRS worked example: TDEE 2,772.6, so a loss can go no lower than 2,080 kcal. */
const workedExample: TargetInput = {
  sex: 'male',
  ageYears: 22,
  heightCm: 175,
  weightKg: 80,
  activityLevel: 'moderate',
  goal: 'lose',
  pace: 'steady',
};

/** A male profile with a low TDEE (1,566), so only the 1,500 minimum matters. */
const lowTdeeMale: TargetInput = {
  sex: 'male',
  ageYears: 60,
  heightCm: 160,
  weightKg: 60,
  activityLevel: 'sedentary',
  goal: 'lose',
  pace: 'steady',
};

describe('T-8: a male profile types 1,000 kcal', () => {
  it('is refused, showing the 1,500 kcal minimum', () => {
    expect(checkCustomTarget(1000, lowTdeeMale)).toEqual({
      ok: false,
      code: 'BELOW_MINIMUM',
      limitKcal: 1500,
    });
  });

  it('accepts exactly the minimum', () => {
    expect(checkCustomTarget(1500, lowTdeeMale)).toMatchObject({ ok: true, kcal: 1500 });
  });
});

describe('the 25% loss cap also applies to custom targets', () => {
  it('refuses 2,079 and shows 2,080 (75% of 2,772.6, rounded up)', () => {
    expect(checkCustomTarget(2079, workedExample)).toEqual({
      ok: false,
      code: 'TOO_FAR_BELOW_TDEE',
      limitKcal: 2080,
    });
  });

  it('accepts 2,080', () => {
    expect(checkCustomTarget(2080, workedExample).ok).toBe(true);
  });

  it('shows the higher limit when both are broken', () => {
    // 1,000 is below the 1,500 minimum AND below 2,080; 2,080 is the number that works.
    expect(checkCustomTarget(1000, workedExample)).toEqual({
      ok: false,
      code: 'TOO_FAR_BELOW_TDEE',
      limitKcal: 2080,
    });
  });

  it('applies even when the goal is maintain (any number below TDEE is a loss)', () => {
    expect(
      checkCustomTarget(2000, { ...workedExample, goal: 'maintain', pace: undefined }),
    ).toEqual({ ok: false, code: 'TOO_FAR_BELOW_TDEE', limitKcal: 2080 });
  });
});

describe('the 5,000 kcal maximum (D-9)', () => {
  it('accepts 5,000', () => {
    expect(checkCustomTarget(5000, workedExample).ok).toBe(true);
  });

  it('refuses 5,001', () => {
    expect(checkCustomTarget(5001, workedExample)).toEqual({
      ok: false,
      code: 'ABOVE_MAXIMUM',
      limitKcal: 5000,
    });
  });
});

describe('macros come from the custom number (D-9)', () => {
  it('2,500 kcal for the worked example', () => {
    // protein 2.0 x 80 = 160 g; fat 625 kcal = 69.4 g; carbs (2,500 - 640 - 625) / 4 = 308.75
    expect(checkCustomTarget(2500, workedExample)).toEqual({
      ok: true,
      kcal: 2500,
      proteinG: 160,
      fatG: 69,
      carbsG: 309,
    });
  });
});

it('rejects a number that is not whole', () => {
  expect(() => checkCustomTarget(2000.5, workedExample)).toThrow('whole number');
});
