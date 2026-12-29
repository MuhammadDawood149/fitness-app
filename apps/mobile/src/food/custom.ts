// Reading the "create custom food" form (FR-1.16). The user types the numbers for 100 g or for
// one serving; they are stored per 100 g (P1-D-16).
import { customFoodRequestSchema, gramsSchema } from '@easyfit/shared';
import type { CustomFoodRequest, Per100g } from '@easyfit/shared';
import { parseDecimal } from '@/lib/numbers';

export type ServingText = { id?: string; name: string; grams: string };
export type Basis = 'per100g' | 'perServing';
export const NUMBERS = ['kcal', 'proteinG', 'carbsG', 'fatG'] as const;
export type NumberTexts = Record<(typeof NUMBERS)[number], string>;

export function readServing({ id, name, grams }: ServingText) {
  const weight = parseDecimal(grams);
  if (name.trim() === '' || weight === null || !gramsSchema.safeParse(weight).success) return null;
  return { ...(id ? { id } : {}), name: name.trim(), grams: weight };
}

/** The four numbers as typed, or null if one is missing. */
export function readNumbers(texts: NumberTexts): Per100g | null {
  const [kcal, proteinG, carbsG, fatG] = NUMBERS.map((field) => parseDecimal(texts[field]));
  if (kcal == null || proteinG == null || carbsG == null || fatG == null) return null;
  return { kcal, proteinG, carbsG, fatG };
}

/** The food to send, or null if the numbers can't be true, e.g. 40 g of protein in 30 g. */
export function toRequest(
  name: string,
  servings: { id?: string; name: string; grams: number }[],
  numbers: Per100g,
  basis: Basis,
): CustomFoodRequest | null {
  const grams = basis === 'per100g' ? 100 : (servings[0]?.grams ?? 100);
  // 3 decimals, like the database.
  const per100 = (value: number) => Math.round((value / grams) * 100 * 1000) / 1000;
  const per100g = {
    kcal: per100(numbers.kcal),
    proteinG: per100(numbers.proteinG),
    carbsG: per100(numbers.carbsG),
    fatG: per100(numbers.fatG),
  };
  // One gram of room for rounded numbers on labels.
  if (per100g.proteinG + per100g.carbsG + per100g.fatG > 101) return null;
  const result = customFoodRequestSchema.safeParse({
    name,
    per100g,
    servings: servings.map((serving, i) => ({ ...serving, isDefault: i === 0 })),
  });
  return result.success ? result.data : null;
}
