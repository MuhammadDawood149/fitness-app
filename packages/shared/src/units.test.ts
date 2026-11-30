import { describe, expect, it } from 'vitest';
import {
  cmToFeetInches,
  feetInchesToCm,
  kgToPounds,
  poundsToKg,
  roundTo1Decimal,
} from './units.ts';

describe('T-5: 5 ft 9 in and 176 lb', () => {
  it('are stored as 175.3 cm and 79.8 kg', () => {
    expect(feetInchesToCm(5, 9)).toBe(175.3);
    expect(poundsToKg(176)).toBe(79.8);
  });

  it('are shown back as 5 ft 9 in and 176 lb', () => {
    expect(cmToFeetInches(175.3)).toEqual({ feet: 5, inches: 9 });
    expect(kgToPounds(79.8)).toBe(176);
  });
});

describe('display never shows 12 inches', () => {
  it('rounds 5 ft 11.6 in up to 6 ft 0 in', () => {
    expect(cmToFeetInches(181.9)).toEqual({ feet: 6, inches: 0 });
  });
});

describe('roundTo1Decimal', () => {
  it('rounds to one decimal place', () => {
    expect(roundTo1Decimal(175.26)).toBe(175.3);
    expect(roundTo1Decimal(79.83)).toBe(79.8);
    expect(roundTo1Decimal(80)).toBe(80);
  });
});

// Every value a user can type must come back exactly as they typed it.
// The ranges cover the database limits: 120-230 cm and 30-300 kg (SRS section 5).
describe('round trips across the whole allowed range', () => {
  it('every height from 3 ft 11 in to 7 ft 6 in', () => {
    for (let total = 47; total <= 90; total++) {
      const feet = Math.floor(total / 12);
      const inches = total % 12;
      expect(cmToFeetInches(feetInchesToCm(feet, inches))).toEqual({ feet, inches });
    }
  });

  it('every whole pound from 67 lb to 661 lb', () => {
    for (let lb = 67; lb <= 661; lb++) {
      expect(kgToPounds(poundsToKg(lb))).toBe(lb);
    }
  });
});
