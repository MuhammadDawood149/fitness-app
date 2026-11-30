// Converting between metric and imperial units (FR-0.10).
// Values are always STORED in metric, to 1 decimal place (T-5: 175.3 cm, 79.8 kg).
// Imperial values are only for showing to the user, in whole inches and whole pounds.

const CM_PER_INCH = 2.54; // exact, by definition
const KG_PER_LB = 0.45359237; // exact, by definition
const INCHES_PER_FOOT = 12;

/** Rounds to 1 decimal place, e.g. 175.26 -> 175.3. */
export function roundTo1Decimal(value: number): number {
  return Math.round(value * 10) / 10;
}

/** 5 ft 9 in -> 175.3 cm (stored value). */
export function feetInchesToCm(feet: number, inches: number): number {
  return roundTo1Decimal((feet * INCHES_PER_FOOT + inches) * CM_PER_INCH);
}

/** 176 lb -> 79.8 kg (stored value). */
export function poundsToKg(pounds: number): number {
  return roundTo1Decimal(pounds * KG_PER_LB);
}

/** 175.3 cm -> { feet: 5, inches: 9 } for display. Never shows 12 inches. */
export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalInches = Math.round(cm / CM_PER_INCH);
  return {
    feet: Math.floor(totalInches / INCHES_PER_FOOT),
    inches: totalInches % INCHES_PER_FOOT,
  };
}

/** 79.8 kg -> 176 lb for display. */
export function kgToPounds(kg: number): number {
  return Math.round(kg / KG_PER_LB);
}
