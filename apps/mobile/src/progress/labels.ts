// Weights and lengths as text, in the user's units.
import type { TFunction } from 'i18next';
import { cmToInches, inchesToCm, poundsToKg } from '@easyfit/shared';
import type { UnitSystem } from '@easyfit/shared';
import { formatMacro } from '@/lib/format';
import { unitText } from '@/gym/set-text';

/** 0.3 kg is less than a whole pound, so body weights show pounds with 1 decimal here. */
export const inUnits = (kg: number, units: UnitSystem) =>
  Math.round((units === 'metric' ? kg : kg / poundInKg) * 10) / 10;
const poundInKg = 0.45359237;
export const toKg = (shown: number, units: UnitSystem) =>
  units === 'metric' ? shown : poundsToKg(shown);

/** "68.7 kg" */
export const bodyWeightText = (t: TFunction, kg: number, units: UnitSystem) =>
  t('gym.summary.weight', { weight: formatMacro(inUnits(kg, units)), unit: unitText(t, units) });

/** "0.3 kg less this week", or that more weigh-ins are needed. */
export function changeText(t: TFunction, changeKg: number | null, units: UnitSystem): string {
  if (changeKg === null) return t('progress.fewWeights');
  if (changeKg === 0) return t('progress.sameThisWeek');
  const weight = bodyWeightText(t, Math.abs(changeKg), units);
  return t(changeKg < 0 ? 'progress.lessThisWeek' : 'progress.moreThisWeek', { weight });
}

/** Only the direction, for people who hide their weight (FR-3.4). */
export function directionText(t: TFunction, changeKg: number | null): string {
  if (changeKg === null) return t('progress.fewWeights');
  if (changeKg === 0) return t('progress.steady');
  return t(changeKg < 0 ? 'progress.down' : 'progress.up');
}

export const lengthIn = (cm: number, units: UnitSystem) =>
  units === 'metric' ? cm : cmToInches(cm);
export const lengthToCm = (shown: number, units: UnitSystem) =>
  units === 'metric' ? shown : inchesToCm(shown);
/** "81.3 cm" or "32.0 in" (T3-12) */
export const lengthText = (t: TFunction, cm: number, units: UnitSystem) =>
  t(units === 'metric' ? 'progress.cm' : 'progress.in', {
    length: units === 'metric' ? formatMacro(cm) : cmToInches(cm).toFixed(1),
  });
