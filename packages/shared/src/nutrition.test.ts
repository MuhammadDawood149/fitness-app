import { describe, expect, it } from 'vitest';
import {
  gramsOf,
  kcalFromMacros,
  kcalLooksWrong,
  nutrientsFor,
  sumNutrients,
} from './nutrition.ts';

const roti = { kcal: 297, proteinG: 9.6, carbsG: 46.4, fatG: 7.45 };

describe('nutrientsFor (FR-1.13, NFR-1.12)', () => {
  it('T-4: 2 rotis of 40 g are 80 g, and calories are 0.8 × the value per 100 g', () => {
    const grams = gramsOf(40, 2);
    expect(grams).toBe(80);
    expect(nutrientsFor(roti, grams)).toEqual({
      kcal: 238, // 237.6
      proteinG: 7.7, // 7.68
      carbsG: 37.1, // 37.12
      fatG: 6, // 5.96
    });
  });

  it('rounds halves up, also where floating point stores them slightly too low', () => {
    expect(nutrientsFor({ kcal: 50, proteinG: 1.15, carbsG: 0.05, fatG: 0 }, 100)).toEqual({
      kcal: 50,
      proteinG: 1.2,
      carbsG: 0.1,
      fatG: 0,
    });
    expect(nutrientsFor({ kcal: 1, proteinG: 0, carbsG: 0, fatG: 0 }, 50).kcal).toBe(1);
  });

  it('keeps serving weights to 0.01 g, like the database', () => {
    expect(gramsOf(33.33, 0.25)).toBe(8.33);
  });
});

describe('sumNutrients (P1-D-8)', () => {
  it('adds the rounded numbers exactly, without floating-point crumbs', () => {
    const entry = { kcal: 10, proteinG: 0.1, carbsG: 0.2, fatG: 0.7 };
    expect(sumNutrients([entry, entry, entry])).toEqual({
      kcal: 30,
      proteinG: 0.3,
      carbsG: 0.6,
      fatG: 2.1,
    });
    expect(sumNutrients([])).toEqual({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 });
  });
});

describe('the calorie check for custom foods (FR-1.17)', () => {
  it('T-6: 20 g protein, 20 g carbs and 10 g fat are 250 kcal, so 100 kcal looks wrong', () => {
    const food = { kcal: 100, proteinG: 20, carbsG: 20, fatG: 10 };
    expect(kcalFromMacros(food)).toBe(250);
    expect(kcalLooksWrong(food)).toBe(true);
  });

  it('allows a difference of exactly 15%, and no more', () => {
    const food = { proteinG: 25, carbsG: 0, fatG: 0 }; // 100 kcal
    expect(kcalLooksWrong({ ...food, kcal: 115 })).toBe(false);
    expect(kcalLooksWrong({ ...food, kcal: 85 })).toBe(false);
    expect(kcalLooksWrong({ ...food, kcal: 116 })).toBe(true);
    expect(kcalLooksWrong({ ...food, kcal: 84 })).toBe(true);
  });

  it('is fine with water, and not with calories from nothing', () => {
    expect(kcalLooksWrong({ kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 })).toBe(false);
    expect(kcalLooksWrong({ kcal: 50, proteinG: 0, carbsG: 0, fatG: 0 })).toBe(true);
  });
});
