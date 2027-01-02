// The amount of a food the user is choosing: a serving and how many, or grams (FR-1.12).
import { useState } from 'react';
import { gramsOf, gramsSchema, MAX_ENTRY_GRAMS, quantitySchema } from '@easyfit/shared';
import type { Amount, Entry, Food, Serving } from '@easyfit/shared';
import type { TFunction } from 'i18next';
import type { TranslationKey } from '@/i18n';
import { inLanguage } from '@/i18n/names';
import { formatNumber } from '@/lib/format';
import { numberText, parseDecimal } from '@/lib/numbers';

/** What to choose at the start, e.g. the amount used last time. */
export type StartAmount = { servingId: string | null; quantity: number | null; grams: number };

export const GRAMS = 'grams';
const STEP = 0.25;

/** What was typed, as an amount, or why it isn't one. */
type Reading =
  | { amount: Amount; grams: number; error: null }
  | { amount: null; grams: null; error: TranslationKey };

function read(serving: Serving | null, quantityText: string, gramsText: string): Reading {
  if (serving === null) {
    const grams = parseDecimal(gramsText);
    return gramsSchema.safeParse(grams).success && grams !== null
      ? { amount: { grams }, grams, error: null }
      : { amount: null, grams: null, error: 'food.detail.gramsError' };
  }
  const quantity = parseDecimal(quantityText);
  if (quantity === null || !quantitySchema.safeParse(quantity).success) {
    return { amount: null, grams: null, error: 'food.detail.quantityError' };
  }
  const grams = gramsOf(serving.grams, quantity);
  if (grams > MAX_ENTRY_GRAMS) {
    return { amount: null, grams: null, error: 'food.detail.tooHeavy' };
  }
  return { amount: { servingId: serving.id, quantity }, grams, error: null };
}

export function useAmount(servings: Serving[], start: StartAmount | null) {
  const [choice, setChoice] = useState<string>(() => {
    if (start === null) return servings[0]?.id ?? GRAMS;
    // The serving may have been removed since: then its weight is still right.
    return servings.some((s) => s.id === start.servingId) && start.servingId
      ? start.servingId
      : GRAMS;
  });
  const [quantityText, setQuantityText] = useState(numberText(start?.quantity ?? 1));
  const [gramsText, setGramsText] = useState(numberText(start?.grams ?? 100));

  const serving = servings.find((s) => s.id === choice) ?? null;
  const reading = read(serving, quantityText, gramsText);

  return {
    ...reading,
    choice,
    choose: (next: string) => {
      // Switching to grams starts from the weight that was chosen.
      if (next === GRAMS && reading.grams !== null) setGramsText(String(reading.grams));
      setChoice(next);
    },
    quantityText,
    setQuantityText,
    /** The - and + buttons. */
    step: (direction: 1 | -1) => {
      const now = parseDecimal(quantityText) ?? 1;
      // To the next quarter, also when something like 1.1 was typed.
      const quarters =
        direction === 1 ? Math.floor(now / STEP + 1e-9) + 1 : Math.ceil(now / STEP - 1e-9) - 1;
      setQuantityText(String(Math.min(20, Math.max(STEP, quarters * STEP))));
    },
    gramsText,
    setGramsText,
  };
}

/** "1 plate", "2 × 1 plate" or "150 g". */
export function amountText(
  t: TFunction,
  entry: Pick<Entry, 'servingName' | 'quantity' | 'grams'>,
): string {
  if (entry.servingName === null || entry.quantity === null)
    return t('food.grams', { grams: formatNumber(entry.grams) });
  if (entry.quantity === 1) return inLanguage(entry.servingName);
  return t('food.times', {
    quantity: formatNumber(entry.quantity),
    serving: inLanguage(entry.servingName),
  });
}

/** The serving that is offered first, as an amount to log with one tap. */
export function defaultStart(food: Food): StartAmount {
  const first = food.servings[0];
  return first
    ? { servingId: first.id, quantity: 1, grams: first.grams }
    : { servingId: null, quantity: null, grams: 100 };
}

/** The start as something the backend accepts, or grams if that serving no longer exists. */
export function toAmount(food: Food, { servingId, quantity, grams }: StartAmount): Amount {
  return servingId !== null && quantity !== null && food.servings.some((s) => s.id === servingId)
    ? { servingId, quantity }
    : { grams };
}
