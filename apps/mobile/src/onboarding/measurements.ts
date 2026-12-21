// Reading height and weight typed in either unit system (FR-0.10). Values are returned in
// metric, rounded to 1 decimal place, or null when they are outside the allowed range.
import {
  feetInchesToCm,
  heightCmSchema,
  poundsToKg,
  roundTo1Decimal,
  weightKgSchema,
} from '@easyfit/shared';
import type { UnitSystem } from '@easyfit/shared';
import { parseDecimal, parseWhole } from '@/lib/numbers';

/** The typed height in cm (1 decimal), or null if it isn't a valid height. */
export function readHeightCm(units: UnitSystem, cm: string, feet: string, inches: string) {
  let value: number | null;
  if (units === 'metric') {
    const parsed = parseDecimal(cm);
    value = parsed === null ? null : roundTo1Decimal(parsed);
  } else {
    const f = parseWhole(feet);
    const i = inches.trim() === '' ? 0 : parseWhole(inches);
    value = f === null || i === null || i > 11 ? null : feetInchesToCm(f, i);
  }
  return value !== null && heightCmSchema.safeParse(value).success ? value : null;
}

/** The typed weight in kg (1 decimal), or null if it isn't a valid weight. */
export function readWeightKg(units: UnitSystem, text: string) {
  let value: number | null;
  if (units === 'metric') {
    const parsed = parseDecimal(text);
    value = parsed === null ? null : roundTo1Decimal(parsed);
  } else {
    const pounds = parseWhole(text);
    value = pounds === null ? null : poundsToKg(pounds);
  }
  return value !== null && weightKgSchema.safeParse(value).success ? value : null;
}
