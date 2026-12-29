// The Phase 2 rules (SRS section 3; tests T2-1 to T2-3, T2-5, T2-9 to T2-11 and T2-15).
import { describe, expect, it } from 'vitest';
import type { Equipment, Experience } from './enums.ts';
import {
  bestsOf,
  defaultWeekdays,
  newRecords,
  oneRepMaxKg,
  progressionHint,
  shownWeight,
  storedWeight,
  suggestPlan,
  volumeKg,
  weekdayOf,
} from './gym.ts';
import type { ExerciseType, LoadType, SetNumbers } from './gym.ts';

const lift = (weightKg: number | null, ...reps: number[]): SetNumbers[] =>
  reps.map((r) => ({ weightKg, reps: r, seconds: null }));
const hold = (...seconds: number[]): SetNumbers[] =>
  seconds.map((s) => ({ weightKg: null, reps: null, seconds: s }));

describe('suggestPlan (section 3.2)', () => {
  // [days chosen, experience, equipment, split, days]
  it.each<[number, Experience, Equipment, string, number]>([
    [3, 'beginner', 'full_gym', 'full_body', 3], // T2-1
    [6, 'beginner', 'full_gym', 'upper_lower', 4], // T2-2
    [5, 'intermediate', 'home_dumbbells', 'upper_lower', 4], // T2-3
    [2, 'advanced', 'full_gym', 'full_body', 2],
    [4, 'intermediate', 'full_gym', 'upper_lower', 4],
    [5, 'beginner', 'full_gym', 'upper_lower', 4],
    [5, 'intermediate', 'full_gym', 'upper_lower_ppl', 5],
    [6, 'advanced', 'full_gym', 'push_pull_legs', 6],
    [6, 'advanced', 'bodyweight', 'upper_lower', 4],
    [2, 'beginner', 'bodyweight', 'full_body', 2],
  ])('%i days, %s, %s: %s on %i days', (daysPerWeek, experience, equipment, split, days) => {
    expect(suggestPlan({ daysPerWeek, experience, equipment })).toEqual({
      split,
      daysPerWeek: days,
      equipment,
      level: experience === 'beginner' ? 'beginner' : 'intermediate',
      fewerDays: days < daysPerWeek,
    });
  });
});

describe('weekdays (section 3.3)', () => {
  it('T2-5: 3 days are Monday, Wednesday and Friday', () => {
    expect(defaultWeekdays(3)).toEqual([1, 3, 5]);
  });

  it('gives every day its own weekday', () => {
    for (let days = 2; days <= 6; days++) expect(new Set(defaultWeekdays(days)).size).toBe(days);
  });

  it('knows the weekday of a date, with Sunday as 7', () => {
    expect(weekdayOf('2026-12-28')).toBe(1);
    expect(weekdayOf('2027-01-03')).toBe(7);
  });
});

describe('weights in kg and lb (NFR-2.5)', () => {
  it('T2-15: 100 kg is 220.5 lb, and still 100 kg', () => {
    expect(shownWeight(100, 'imperial')).toBe(220.5);
    expect(shownWeight(100, 'metric')).toBe(100);
  });

  it('shows every weight as it was typed', () => {
    for (let i = 0; i <= 11000; i += 5)
      expect(shownWeight(storedWeight(i / 10, 'imperial'), 'imperial')).toBe(i / 10);
    for (let i = 0; i <= 50000; i += 25)
      expect(shownWeight(storedWeight(i / 100, 'metric'), 'metric')).toBe(i / 100);
  });
});

describe('volume and one-rep max (section 3.5)', () => {
  it('adds up weight × reps; bodyweight counts only the added weight', () => {
    expect(volumeKg([...lift(40, 12, 10), ...lift(null, 15), ...lift(5, 8), ...hold(60)])).toBe(
      920,
    );
  });

  it('T2-11: 60 kg × 5 is 70 kg', () => {
    expect(lift(60, 5).map(oneRepMaxKg)).toEqual([70]);
  });

  it('has no estimate above 12 reps, or without weight or reps', () => {
    const sets = [...lift(60, 13, 0), ...lift(null, 5), ...lift(0, 5), ...hold(30)];
    expect(sets.map(oneRepMaxKg)).toEqual([null, null, null, null, null]);
    expect(lift(60, 12).map(oneRepMaxKg)).toEqual([84]);
  });
});

describe('newRecords (FR-2.23)', () => {
  it('T2-11: marks a better one-rep max', () => {
    const before = bestsOf([...lift(60, 4), ...lift(65, 1)]);
    expect(newRecords(before, lift(60, 5))).toEqual([
      { kind: 'one_rep_max', kg: 70 },
      { kind: 'most_reps', kg: 60, reps: 5 },
    ]);
  });

  it('marks a heavier weight', () => {
    expect(newRecords(bestsOf(lift(60, 5)), lift(62.5, 1))).toEqual([
      { kind: 'heaviest', kg: 62.5 },
    ]);
  });

  it('marks more bodyweight reps', () => {
    expect(newRecords(bestsOf(lift(null, 8)), lift(null, 7, 10))).toEqual([
      { kind: 'most_reps', kg: 0, reps: 10 },
    ]);
  });

  it('marks nothing the first time, or for doing the same again', () => {
    expect(newRecords(bestsOf([]), lift(60, 5))).toEqual([]);
    expect(newRecords(bestsOf(lift(60, 5)), lift(60, 5))).toEqual([]);
    expect(newRecords(bestsOf(lift(60, 0)), lift(60, 1))).toEqual([]);
  });
});

describe('progressionHint (section 3.4)', () => {
  const plan = { sets: 3, repMin: 8, repMax: 12 };
  const hint = (
    loadType: LoadType,
    last: SetNumbers[],
    secondLast: SetNumbers[] = [],
    units: 'metric' | 'imperial' = 'metric',
  ) => {
    const type: ExerciseType = loadType === 'bodyweight' ? 'bodyweight_reps' : 'weight_reps';
    return progressionHint({ type, loadType }, plan, last, secondLast, units);
  };

  it('T2-9: 3 × 12 at 40 kg says +2.5 kg, or +5 lb', () => {
    const last = lift(40, 12, 12, 12);
    expect(hint('barbell', last)).toEqual({ kind: 'add_weight', step: 2.5, units: 'metric' });
    expect(hint('machine', last, [], 'imperial')).toEqual({
      kind: 'add_weight',
      step: 5,
      units: 'imperial',
    });
  });

  it('suits dumbbells and bodyweight', () => {
    expect(hint('dumbbell', lift(10, 12, 13, 12))).toEqual({ kind: 'next_dumbbells' });
    expect(hint('bodyweight', lift(null, 12, 12, 12))).toEqual({ kind: 'more_reps_or_harder' });
  });

  it('needs every set of the plan, at the same weight', () => {
    expect(hint('barbell', lift(40, 12, 12))).toEqual({ kind: 'one_more_rep' });
    expect(hint('barbell', [...lift(40, 12, 12), ...lift(35, 12)])).toEqual({
      kind: 'one_more_rep',
    });
  });

  it('T2-10: below the range twice in a row says stay or drop', () => {
    const low = lift(40, 9, 8, 7);
    expect(hint('barbell', low, low)).toEqual({ kind: 'stay_or_drop' });
    expect(hint('bodyweight', low, low)).toEqual({ kind: 'stay_or_easier' });
    expect(hint('barbell', low, lift(40, 8, 8, 8))).toEqual({ kind: 'one_more_rep' });
    expect(hint('barbell', low)).toEqual({ kind: 'one_more_rep' });
  });

  it('counts seconds for timed exercises', () => {
    const timed = (...sets: SetNumbers[][]) =>
      progressionHint(
        { type: 'timed', loadType: 'bodyweight' },
        { sets: 2, repMin: 20, repMax: 40 },
        sets[0] ?? [],
        sets[1] ?? [],
        'metric',
      );
    expect(timed(hold(40, 45))).toEqual({ kind: 'longer_or_harder' });
    expect(timed(hold(30, 25))).toEqual({ kind: 'few_more_seconds' });
    expect(timed(hold(15, 10), hold(15, 15))).toEqual({ kind: 'stay_or_easier' });
  });

  it('says nothing for an exercise that was never done', () => {
    expect(hint('barbell', [])).toBeNull();
  });
});
