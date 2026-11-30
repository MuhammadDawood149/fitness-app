import { describe, expect, it } from 'vitest';
import { ageOn, isOldEnough, isoDateSchema } from './dates.ts';

describe('ageOn', () => {
  it('counts whole years', () => {
    expect(ageOn('2004-06-15', '2026-11-30')).toBe(22);
  });

  it('is one less the day before the birthday', () => {
    expect(ageOn('2004-12-01', '2026-11-30')).toBe(21);
  });

  it('goes up on the birthday itself', () => {
    expect(ageOn('2004-11-30', '2026-11-30')).toBe(22);
  });

  describe('born on 29 February', () => {
    it('is not a year older on 28 February in a non-leap year', () => {
      expect(ageOn('2008-02-29', '2025-02-28')).toBe(16);
    });

    it('is a year older on 1 March in a non-leap year', () => {
      expect(ageOn('2008-02-29', '2025-03-01')).toBe(17);
    });

    it('is a year older on 29 February in a leap year', () => {
      expect(ageOn('2008-02-29', '2028-02-29')).toBe(20);
    });
  });

  it('throws on an invalid date', () => {
    expect(() => ageOn('2004-02-30', '2026-11-30')).toThrow('Invalid date');
  });
});

describe('isOldEnough (FR-0.9, T-4)', () => {
  it('is false at 15 (T-4)', () => {
    expect(isOldEnough('2011-01-01', '2026-11-30')).toBe(false);
  });

  it('is false on the day before the 16th birthday', () => {
    expect(isOldEnough('2010-12-01', '2026-11-30')).toBe(false);
  });

  it('is true on the 16th birthday', () => {
    expect(isOldEnough('2010-11-30', '2026-11-30')).toBe(true);
  });
});

describe('isoDateSchema', () => {
  it.each(['2026-11-30', '2024-02-29'])('accepts %s', (value) => {
    expect(isoDateSchema.safeParse(value).success).toBe(true);
  });

  it.each(['2025-02-29', '2026-13-01', '2026-11-31', '30-11-2026', '2026-1-5', ''])(
    'rejects %s',
    (value) => {
      expect(isoDateSchema.safeParse(value).success).toBe(false);
    },
  );
});
