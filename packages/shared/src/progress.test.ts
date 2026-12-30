import { describe, expect, it } from 'vitest';
import { addDays } from './dates.ts';
import {
  checkInRequestSchema,
  cmToInches,
  inchesToCm,
  measurementRequestSchema,
  mondayOf,
  rangeQuerySchema,
  shouldSeeDoctor,
  streakOf,
  trendOf,
  trendOn,
  weeklyChange,
  weeklyQuerySchema,
  weeklySummaryOf,
  type CheckIn,
  type Pain,
  type WeekFacts,
} from './progress.ts';

const MONDAY = '2026-12-14';
const day = (n: number) => addDays(MONDAY, n);
const weights = (...list: [number, number][]) =>
  list.map(([n, weightKg]) => ({ date: day(n), weightKg }));
const pain = (bodyPart: Pain['bodyPart'], level: number): Pain => ({
  bodyPart,
  side: null,
  level,
  duringWorkout: false,
  sessionId: null,
});
const checkIn = (n: number, changes: Partial<CheckIn> = {}): CheckIn => ({
  date: day(n),
  energy: 3,
  sleepHours: 7,
  sleepQuality: 3,
  mood: 3,
  note: null,
  symptoms: [],
  pains: [],
  ...changes,
});

describe('trend weight (section 3.1)', () => {
  it('T3-1: 80.0, 81.0, nothing, 79.0 gives 80.0, 80.1, 80.1, 79.99', () => {
    const trend = trendOf(weights([0, 80], [1, 81], [3, 79]));
    const values = [0, 1, 2, 3].map((n) => trendOn(trend, day(n)));
    expect(values[0]).toBe(80);
    expect(values[1]).toBeCloseTo(80.1, 10);
    expect(values[2]).toBeCloseTo(80.1, 10);
    expect(values[3]).toBeCloseTo(79.99, 10);
    expect(trendOn(trend, day(-1))).toBeNull();
  });

  it('T3-2: no weekly change before there are 7 days of data', () => {
    const trend = trendOf(weights([0, 80], [1, 79], [2, 78], [3, 77]));
    expect(weeklyChange(trend, day(3))).toBeNull();
    expect(weeklyChange(trend, day(6))).toBeNull();
    expect(weeklyChange(trend, day(7))).toBe(-0.6);
    expect(weeklyChange([], day(7))).toBeNull();
  });

  it('never says minus zero', () => {
    expect(weeklyChange(trendOf(weights([0, 80], [7, 79.9])), day(7))).toBe(0);
    expect(Object.is(weeklyChange(trendOf(weights([0, 80], [7, 79.9])), day(7)), 0)).toBe(true);
  });
});

describe('streaks (section 3.3)', () => {
  const days = (...list: number[]) => list.map(day);

  it('counts days in a row, and today only once it is done', () => {
    expect(streakOf([], day(0))).toEqual({ current: 0, longest: 0 });
    expect(streakOf(days(0, 1, 2), day(3))).toEqual({ current: 3, longest: 3 });
    expect(streakOf(days(0, 1, 2, 3), day(3))).toEqual({ current: 4, longest: 4 });
  });

  it('T3-4: survives one missed day, ends with the second in the same week', () => {
    expect(streakOf(days(0, 2), day(3)).current).toBe(2); // Tuesday missed, Thursday is today
    expect(streakOf(days(0, 2), day(4))).toEqual({ current: 0, longest: 2 });
    expect(streakOf(days(0, 2, 4), day(4))).toEqual({ current: 1, longest: 2 });
  });

  it('has a new free day each Monday', () => {
    // Sunday and the Monday after it are missed: one in each week.
    expect(streakOf(days(4, 5, 8), day(8)).current).toBe(3);
  });

  it('a new streak starts with its own free day', () => {
    // Tuesday and Wednesday end the first one; Friday is the free day of the second.
    expect(streakOf(days(0, 3, 5), day(5))).toEqual({ current: 2, longest: 2 });
  });
});

describe('see a doctor (FR-3.14)', () => {
  it('T3-6: strong pain at once, or the same part in 3 check-ins in a row', () => {
    const knee = checkIn(0, { pains: [pain('knee', 3)] });
    const none = checkIn(0);
    expect(shouldSeeDoctor([checkIn(0, { pains: [pain('knee', 8)] })])).toBe(true);
    expect(shouldSeeDoctor([checkIn(0, { pains: [pain('knee', 7)] })])).toBe(true);
    expect(shouldSeeDoctor([knee, knee, knee])).toBe(true);
    expect(shouldSeeDoctor([knee, knee])).toBe(false);
    expect(shouldSeeDoctor([knee, none, knee, knee])).toBe(false);
    expect(shouldSeeDoctor([knee, knee, checkIn(0, { pains: [pain('neck', 3)] })])).toBe(false);
    expect(shouldSeeDoctor([none, knee, knee, knee])).toBe(false);
    expect(shouldSeeDoctor([])).toBe(false);
  });
});

describe('weekly summary (section 3.2)', () => {
  const nothing: WeekFacts = {
    foodDays: [],
    workoutsDone: 0,
    plan: null,
    weights: [],
    checkIns: [],
  };
  const summary = (facts: Partial<WeekFacts>) => weeklySummaryOf(MONDAY, { ...nothing, ...facts });

  it('T3-3: days with nothing logged are left out of the averages', () => {
    const kcal = [1700, 1900, 1800, 1750, 1850];
    const foodDays = kcal.map((value, n) => ({
      date: day(n),
      kcal: value,
      proteinG: 100 + n,
      targetKcal: n < 4 ? 2000 : null,
    }));
    expect(summary({ foodDays })).toMatchObject({
      daysLogged: 5,
      averageKcal: 1800,
      averageProteinG: 102,
      averageTargetKcal: 2000,
    });
  });

  it('T3-13: workouts done and planned, only from the day the plan was made', () => {
    const plan = { createdOn: '2026-11-01', weekdays: [1, 3, 5] };
    expect(summary({ workoutsDone: 2, plan })).toMatchObject({
      workoutsDone: 2,
      workoutsPlanned: 3,
    });
    expect(summary({ plan: { ...plan, createdOn: day(2) } }).workoutsPlanned).toBe(2);
    expect(summary({ plan: { ...plan, weekdays: [null, null] } }).workoutsPlanned).toBe(2);
  });

  it('T3-14: a tie between symptoms goes to the most recent', () => {
    const having = (n: number, symptom: 'bloating' | 'acidity' | 'nausea') =>
      checkIn(n, { symptoms: [{ symptom, severity: 'mild' }] });
    const checkIns = [
      having(5, 'acidity'),
      having(0, 'bloating'),
      having(1, 'acidity'),
      having(2, 'bloating'),
      having(6, 'nausea'),
    ];
    expect(summary({ checkIns }).commonSymptom).toBe('acidity');
  });

  it('the change of the trend from Sunday to Sunday, and the averages of the check-ins', () => {
    const facts = {
      weights: weights([-1, 80], [3, 78]),
      checkIns: [checkIn(0, { energy: 4, sleepHours: 7.5 }), checkIn(1, { sleepHours: 6 })],
    };
    expect(summary(facts)).toMatchObject({
      weightChangeKg: -0.2,
      averageEnergy: 3.5,
      averageSleepHours: 6.8,
      checkIns: 2,
    });
  });

  it('an empty week has no averages', () => {
    expect(summary({})).toEqual({
      week: MONDAY,
      daysLogged: 0,
      averageKcal: null,
      averageTargetKcal: null,
      averageProteinG: null,
      workoutsDone: 0,
      workoutsPlanned: null,
      weightChangeKg: null,
      checkIns: 0,
      averageEnergy: null,
      averageSleepHours: null,
      commonSymptom: null,
    });
  });
});

describe('requests', () => {
  const answers = {
    today: MONDAY,
    energy: 3,
    sleepHours: 7.5,
    sleepQuality: 4,
    mood: 5,
    note: null,
    symptoms: [],
    pains: [],
  };
  const ok = (changes: object) =>
    checkInRequestSchema.safeParse({ ...answers, ...changes }).success;

  it('checks the ranges of a check-in (FR-3.8 to FR-3.11)', () => {
    expect(ok({})).toBe(true);
    expect(ok({ energy: 0 })).toBe(false);
    expect(ok({ energy: 6 })).toBe(false);
    expect(ok({ sleepHours: 14.5 })).toBe(false);
    expect(ok({ sleepHours: 7.25 })).toBe(false);
    expect(ok({ note: 'x'.repeat(501) })).toBe(false);
    expect(ok({ pains: [pain('knee', 11)] })).toBe(false);
    expect(ok({ pains: [pain('knee', 3), pain('knee', 4)] })).toBe(false);
    const bloating = { symptom: 'bloating', severity: 'mild' };
    expect(ok({ symptoms: [bloating] })).toBe(true);
    expect(ok({ symptoms: [bloating, bloating] })).toBe(false);
    expect(ok({ symptoms: [{ symptom: 'headache', severity: 'mild' }] })).toBe(false);
  });

  it('a week is asked for by its Monday', () => {
    expect(mondayOf(day(6))).toBe(MONDAY);
    expect(mondayOf(MONDAY)).toBe(MONDAY);
    expect(weeklyQuerySchema.safeParse({ today: MONDAY, week: MONDAY }).success).toBe(true);
    expect(weeklyQuerySchema.safeParse({ today: MONDAY, week: day(1) }).success).toBe(false);
  });

  it('a range runs forward and is at most a year', () => {
    expect(rangeQuerySchema.safeParse({ from: day(0), to: day(7) }).success).toBe(true);
    expect(rangeQuerySchema.safeParse({ from: day(7), to: day(0) }).success).toBe(false);
    expect(rangeQuerySchema.safeParse({ from: day(0), to: day(400) }).success).toBe(false);
  });

  it('T3-12: 32 inches is 81.3 cm and comes back as 32', () => {
    expect(inchesToCm(32)).toBe(81.3);
    expect(cmToInches(81.3)).toBe(32);
    const none = { waist: null, hips: null, chest: null, neck: null, arm: null, thigh: null };
    const send = (changes: object) =>
      measurementRequestSchema.safeParse({ today: MONDAY, date: MONDAY, ...none, ...changes });
    expect(send({ waist: 81.3 }).success).toBe(true);
    expect(send({}).success).toBe(false);
    expect(send({ waist: 9 }).success).toBe(false);
    expect(send({ waist: 81.28 }).success).toBe(false);
  });
});
