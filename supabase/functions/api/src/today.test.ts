import { describe, expect, it } from 'vitest';
import { isTodayAcceptable } from './today.ts';

describe('D-35: the phone\'s "today" must be within one day of the server\'s UTC date', () => {
  // 20 December 2026, 21:30 UTC. In Pakistan (UTC+5) it is already 21 December.
  const now = new Date('2026-12-20T21:30:00Z');

  it('accepts the same day, the day before and the day after', () => {
    expect(isTodayAcceptable('2026-12-20', now)).toBe(true);
    expect(isTodayAcceptable('2026-12-19', now)).toBe(true);
    expect(isTodayAcceptable('2026-12-21', now)).toBe(true);
  });

  it('refuses two days away', () => {
    expect(isTodayAcceptable('2026-12-18', now)).toBe(false);
    expect(isTodayAcceptable('2026-12-22', now)).toBe(false);
  });

  it('works across a year end', () => {
    const newYear = new Date('2026-12-31T23:00:00Z');
    expect(isTodayAcceptable('2027-01-01', newYear)).toBe(true);
    expect(isTodayAcceptable('2027-01-02', newYear)).toBe(false);
  });
});
