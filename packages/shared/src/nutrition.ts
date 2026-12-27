// Nutrient maths for food logging (FR-1.12 to FR-1.17, NFR-1.12). The app uses it for the preview
// and the backend for the saved values, so both always show the same numbers (P1-D-9).

/** Calories and macros of 100 g of a food. */
export interface Per100g {
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
}

/** Calories and macros of an amount: whole kcal, macros to 0.1 g (NFR-1.12). */
export type Nutrients = Per100g;

/** The heaviest entry allowed, in grams (section 4, P1-D-5). */
export const MAX_ENTRY_GRAMS = 5000;

/**
 * Rounds halves up. The tiny extra makes numbers that should end in exactly 5, but are stored a
 * hair lower (1.005 is really 1.00499...), round the way a person expects.
 */
function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor + 1e-6) / factor;
}

/** The weight of a serving × a quantity, to 0.01 g like the database. */
export function gramsOf(servingGrams: number, quantity: number): number {
  return round(servingGrams * quantity, 2);
}

/** What an amount of a food contains (FR-1.13). */
export function nutrientsFor(per100g: Per100g, grams: number): Nutrients {
  return {
    kcal: round((per100g.kcal * grams) / 100, 0),
    proteinG: round((per100g.proteinG * grams) / 100, 1),
    carbsG: round((per100g.carbsG * grams) / 100, 1),
    fatG: round((per100g.fatG * grams) / 100, 1),
  };
}

/** Adds up entries that are already rounded, so totals match what is on the screen (P1-D-8). */
export function sumNutrients(items: readonly Nutrients[]): Nutrients {
  const total = { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  for (const item of items) {
    total.kcal += item.kcal;
    total.proteinG += item.proteinG;
    total.carbsG += item.carbsG;
    total.fatG += item.fatG;
  }
  return {
    kcal: total.kcal,
    proteinG: round(total.proteinG, 1),
    carbsG: round(total.carbsG, 1),
    fatG: round(total.fatG, 1),
  };
}

/** Calories worked out from the macros: protein and carbs × 4, fat × 9 (FR-1.17). */
export function kcalFromMacros(food: Omit<Per100g, 'kcal'>): number {
  return food.proteinG * 4 + food.carbsG * 4 + food.fatG * 9;
}

/** FR-1.17: true when the calories are more than 15% away from what the macros add up to. */
export function kcalLooksWrong(food: Per100g): boolean {
  const expected = kcalFromMacros(food);
  return Math.abs(food.kcal - expected) > expected * 0.15 + 1e-6;
}
