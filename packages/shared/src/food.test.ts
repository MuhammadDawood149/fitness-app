import { describe, expect, it } from 'vitest';
import { addDays } from './dates.ts';
import { amountSchema, customFoodRequestSchema, foodSearchQuerySchema } from './food.ts';

const id = '3f0e8a52-6a1c-4c3e-9f57-0a6f1d2b3c4d';
const ok = (value: unknown) => amountSchema.safeParse(value).success;

describe('amounts (FR-1.12)', () => {
  it('accepts a quantity from 0.25 to 20 in steps of 0.25', () => {
    for (const quantity of [0.25, 1, 2.75, 20]) expect(ok({ servingId: id, quantity })).toBe(true);
    for (const quantity of [0, 0.1, 0.3, 20.25])
      expect(ok({ servingId: id, quantity })).toBe(false);
  });

  it('accepts grams up to 5,000 instead, but never both at once', () => {
    expect(ok({ grams: 5000 })).toBe(true);
    expect(ok({ grams: 0 })).toBe(false);
    expect(ok({ grams: 5001 })).toBe(false);
    expect(ok({ servingId: id, quantity: 1, grams: 10 })).toBe(false);
  });
});

describe('custom foods (FR-1.16)', () => {
  const per100g = { kcal: 100, proteinG: 1, carbsG: 1, fatG: 1 };
  const serving = { name: '1 cup', grams: 200, isDefault: true };
  const valid = (servings: unknown[]) =>
    customFoodRequestSchema.safeParse({ name: 'Chai', per100g, servings }).success;

  it('needs at least one serving and exactly one default', () => {
    expect(valid([serving])).toBe(true);
    expect(valid([])).toBe(false);
    expect(valid([serving, serving])).toBe(false);
    expect(valid([{ ...serving, isDefault: false }])).toBe(false);
  });
});

describe('search (FR-1.7)', () => {
  it('needs 2 characters, not counting spaces, and returns 20 foods by default', () => {
    expect(foodSearchQuerySchema.safeParse({ q: ' r ' }).success).toBe(false);
    expect(foodSearchQuerySchema.parse({ q: ' ro ' })).toEqual({ q: 'ro', limit: 20 });
  });
});

describe('addDays', () => {
  it('crosses months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
});
