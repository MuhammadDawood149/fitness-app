// The rules of Phase 5 section 3 on fixed example data (NFR-5.3).
import { describe, expect, it } from 'vitest';
import {
  addDays,
  lighterSets,
  proposedChangeSchema,
  proposalTypes,
  setsOn,
  type CheckIn,
  type Exercise,
  type Plan,
  type ProposedChange,
  type Workout,
} from '@easyfit/shared';
import {
  calorieProposal,
  chooseProposal,
  foodPatterns,
  lighterWeekProposal,
  painPatterns,
  swapFor,
  tryResult,
  type CalorieFacts,
} from './engine.ts';

const TODAY = '2026-12-29';
/** The date this many days ago. */
const ago = (days: number) => addDays(TODAY, -days);
const range = (from: number, to: number) =>
  Array.from({ length: from - to + 1 }, (_, i) => from - i);

const checkIn = (days: number, extra: Partial<CheckIn> = {}): CheckIn => ({
  date: ago(days),
  energy: 3,
  sleepHours: 7,
  sleepQuality: 3,
  mood: 3,
  note: null,
  symptoms: [],
  pains: [],
  ...extra,
});
const bloated = (days: number) =>
  checkIn(days, { symptoms: [{ symptom: 'bloating', severity: 'mild' }] });
const ate = (food: string, days: number[]) =>
  days.map((day) => ({ date: ago(day), foodId: food, foodName: food }));
/** Check-ins on these days, with bloating on some of them. */
const checkInsOn = (days: number[], bloating: number[]) =>
  days.map((day) => (bloating.includes(day) ? bloated(day) : checkIn(day)));

describe('3.1 food and symptoms', () => {
  // 21 days with a check-in: chana on 6, one day right after it, and 14 without.
  const days = range(21, 1);
  const chana = range(21, 16);
  const other = ate('rice', days);

  it('T5-1: the chana example, 5 of 6 days and 2 of 14', () => {
    const checkIns = checkInsOn(days, [21, 20, 18, 17, 10]);
    expect(foodPatterns([...ate('chana', chana), ...other], checkIns, TODAY)).toContainEqual({
      kind: 'food_symptom',
      foodId: 'chana',
      foodName: 'chana',
      symptom: 'bloating',
      comparable: true,
      evidence: { daysWith: 6, symptomWith: 5, daysWithout: 14, symptomWithout: 2 },
    });
  });

  it('counts a symptom that only comes the next day', () => {
    const eaten = [...ate('chana', [21, 16, 11, 6]), ...other];
    const [found] = foodPatterns(eaten, checkInsOn(days, [20, 15, 10, 5]), TODAY);
    expect(found?.evidence).toEqual({
      daysWith: 4,
      symptomWith: 4,
      daysWithout: 13,
      symptomWithout: 0,
    });
  });

  it('finds nothing when the symptom comes as often without the food', () => {
    const every2nd = days.filter((day) => day % 2 === 0);
    const eaten = [...ate('chana', [21, 18, 15, 12, 9, 6]), ...other];
    const found = foodPatterns(eaten, checkInsOn(days, every2nd), TODAY);
    expect(found.filter((f) => f.comparable)).toEqual([]);
  });

  it('T5-2: roti on 26 of 28 days cannot be compared', () => {
    const month = range(28, 1);
    const eaten = [...ate('roti', range(28, 3)), ...ate('rice', [2, 1])];
    expect(foodPatterns(eaten, checkInsOn(month, range(28, 8)), TODAY)).toEqual([
      expect.objectContaining({ foodId: 'roti', comparable: false }),
    ]);
  });

  it('T5-3: a food on only 3 days is no pattern', () => {
    const eaten = [...ate('chana', [20, 15, 10]), ...other];
    const found = foodPatterns(eaten, checkInsOn(days, [20, 15, 10]), TODAY);
    expect(found).toEqual([]);
  });

  it('names one food per symptom, the one with the largest difference', () => {
    const eaten = [...ate('chana', chana), ...ate('milk', [...chana, 9, 8, 7]), ...other];
    const found = foodPatterns(eaten, checkInsOn(days, chana), TODAY);
    expect(found.map((f) => f.foodId)).toEqual(['chana']);
  });

  it('leaves out days without a check-in, without food, and more than 28 days ago', () => {
    const eaten = ate('chana', [40, 39, 38, 37, 20]);
    expect(foodPatterns(eaten, checkInsOn(range(40, 1), range(40, 1)), TODAY)).toEqual([]);
  });

  it('FR-5.15: compares the days before and during a try', () => {
    const watched = {
      foodId: 'chana',
      symptom: 'bloating' as const,
      startedOn: ago(8),
      tryUntil: ago(2),
    };
    const checkIns = checkInsOn(range(28, 1), [20, 18, 16, 5]);
    const eaten = ate('chana', [20, 5]);
    expect(tryResult(watched, eaten, checkIns, TODAY)).toEqual({
      before: { days: 20, withSymptom: 3 },
      during: { days: 7, withSymptom: 1 },
      daysEaten: 1,
    });
    expect(tryResult(watched, eaten, checkIns, ago(2))).toBeNull();
  });
});

const exercise = (id: string, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  name: id,
  primaryMuscle: 'quads',
  secondaryMuscles: [],
  equipmentLevels: ['full_gym'],
  type: 'weight_reps',
  loadType: 'barbell',
  howTo: [],
  jointTags: [],
  isCustom: false,
  isHidden: false,
  ...extra,
});
const squat = exercise('squat', { jointTags: ['knee', 'lower_back'] });
const bench = exercise('bench', { primaryMuscle: 'chest', jointTags: ['shoulder'] });
const workout = (days: number, exerciseIds: string[], feel: number | null = 4): Workout => ({
  id: `w${days}`,
  planDayId: null,
  name: 'Legs',
  date: ago(days),
  startedAt: `${ago(days)}T10:00:00Z`,
  finishedAt: `${ago(days)}T11:00:00Z`,
  note: null,
  feel,
  sets: exerciseIds.map((exerciseId, i) => ({
    id: `s${days}-${i}`,
    exerciseId,
    setNumber: 1,
    weightKg: 40,
    reps: 10,
    seconds: null,
    completedAt: `${ago(days)}T10:10:00Z`,
  })),
});
const kneePain = (days: number, level = 4) =>
  checkIn(days, {
    pains: [{ bodyPart: 'knee', side: 'left', level, duringWorkout: false, sessionId: null }],
  });
const plan: Plan = {
  id: 'plan',
  name: 'Plan',
  createdAt: `${ago(40)}T10:00:00Z`,
  lightUntil: null,
  days: [
    {
      id: 'day',
      name: 'Legs',
      weekday: 1,
      exercises: ['squat', 'bench'].map((exerciseId) => ({
        exerciseId,
        sets: 3,
        repMin: 8,
        repMax: 12,
        restSeconds: 90,
      })),
    },
  ],
};

describe('3.2 exercises and pain', () => {
  const workouts = [workout(3, ['squat', 'bench']), workout(6, ['squat']), workout(9, ['squat'])];

  it('T5-4: knee pain after 2 of the last 3 squat sessions', () => {
    const found = painPatterns(workouts, [kneePain(3), kneePain(5)], [bench, squat], []);
    expect(found).toEqual([
      {
        kind: 'exercise_pain',
        exerciseId: 'squat',
        bodyPart: 'knee',
        seeProfessional: false,
        evidence: { sessions: 3, painSessions: 2 },
      },
    ]);
  });

  it('is no pattern after one session, or 2 days later', () => {
    expect(painPatterns(workouts, [kneePain(3)], [squat], [])).toEqual([]);
    expect(painPatterns(workouts, [kneePain(1), kneePain(4)], [squat], [])).toEqual([]);
  });

  it('T5-5: strong pain gives no swap, only the advice to see a professional', () => {
    const [found] = painPatterns(workouts, [kneePain(3, 8)], [squat], []);
    expect(found?.seeProfessional).toBe(true);
    if (found) expect(swapFor(found, [squat, exercise('hinge')], 'full_gym', plan)).toBeNull();
  });

  it('FR-5.16: pain on 2 check-ins after a swap gives no second swap', () => {
    const swaps = [{ bodyPart: 'knee', appliedOn: ago(7) }];
    const pains = [kneePain(3), kneePain(6)];
    expect(painPatterns(workouts, pains, [squat], swaps)[0]?.seeProfessional).toBe(true);
    const later = [{ bodyPart: 'knee', appliedOn: ago(4) }];
    expect(painPatterns(workouts, pains, [squat], later)[0]?.seeProfessional).toBe(false);
  });
});

describe('the swap (section 4.1)', () => {
  const [finding] = painPatterns(
    [workout(3, ['squat']), workout(6, ['squat'])],
    [kneePain(3), kneePain(6)],
    [squat],
    [],
  );
  const swap = (others: Exercise[], equipment: 'full_gym' | 'bodyweight' = 'full_gym') =>
    finding ? swapFor(finding, [squat, bench, ...others], equipment, plan) : undefined;

  it('takes the same muscle first, then another big leg muscle (P5-D-2)', () => {
    const hinge = exercise('hinge', { primaryMuscle: 'hamstrings' });
    const press = exercise('press', { loadType: 'machine' });
    expect(swap([hinge, press])).toMatchObject({ fromExerciseId: 'squat', toExerciseId: 'press' });
    expect(swap([hinge])).toMatchObject({ toExerciseId: 'hinge' });
  });

  it.each([
    ['loads the same joint', { jointTags: ['knee'] }],
    ['needs other equipment', { equipmentLevels: ['home_dumbbells'] }],
    ['trains something else', { primaryMuscle: 'back' }],
    ['is timed', { type: 'timed' }],
    ['is not offered any more', { isHidden: true }],
    ['is the user’s own', { isCustom: true }],
  ] as [string, Partial<Exercise>][])('never takes one that %s', (_, extra) => {
    expect(swap([exercise('other', extra)])).toBeNull();
  });

  it('proposes nothing when the exercise is not in the plan', () => {
    if (finding) expect(swapFor(finding, [squat, exercise('x')], 'full_gym', null)).toBeNull();
    const without = { ...plan, days: [] };
    if (finding) expect(swapFor(finding, [squat, exercise('x')], 'full_gym', without)).toBeNull();
  });
});

describe('3.3 calorie target', () => {
  const daily = (weightAt: (day: number) => number) =>
    range(30, 1).map((day) => ({ date: ago(day), weightKg: weightAt(day) }));
  const facts = (extra: Partial<CalorieFacts> = {}): CalorieFacts => ({
    goal: 'lose',
    ageYears: 25,
    foodDays: range(21, 3).map((day) => ({ date: ago(day), kcal: 2050 })), // 19 of 21: 90%
    weights: daily(() => 80),
    targetKcal: 2000,
    targetKcalBefore: 2000,
    ...extra,
  });

  it('T5-13: a flat trend with 90% logged lowers the target by 100', () => {
    expect(calorieProposal(facts(), TODAY)).toEqual({
      type: 'adjust_calories',
      fromKcal: 2000,
      toKcal: 1900,
      evidence: { goal: 'lose', trendChangeKg: 0, daysLogged: 19 },
    });
  });

  it('T5-13: with 60% logged there is no proposal', () => {
    const foodDays = facts().foodDays.slice(0, 13);
    expect(calorieProposal(facts({ foodDays }), TODAY)).toBeNull();
  });

  it('raises it by 150 after losing more than 1% a week', () => {
    const weights = daily((day) => 80 + day * 0.2); // 1.4 kg a week
    expect(calorieProposal(facts({ weights }), TODAY)).toMatchObject({ toKcal: 2150 });
  });

  it('raises it by 100 for "gain" with a flat trend', () => {
    expect(calorieProposal(facts({ goal: 'gain' }), TODAY)).toMatchObject({ toKcal: 2100 });
  });

  it.each([
    ['a normal loss', { weights: daily((day) => 80 + day * 0.07) }],
    ['the goal "maintain"', { goal: 'maintain' }],
    ['eating far from the target', { targetKcal: 1700, targetKcalBefore: 1700 }],
    ['a target that changed in between', { targetKcalBefore: 2100 }],
    ['too few weigh-ins', { weights: daily(() => 80).filter((_, i) => i % 3 === 0) }],
    ['someone under 18', { ageYears: 17 }],
  ] as [string, Partial<CalorieFacts>][])('proposes nothing for %s', (_, extra) => {
    expect(calorieProposal(facts(extra), TODAY)).toBeNull();
  });
});

describe('3.4 lighter week', () => {
  const hard = [workout(2, ['squat'], 2), workout(4, ['squat'], 1), workout(6, ['squat'], 5)];
  const tired = [1, 3, 5].map((day) => checkIn(day, { energy: 2 }));

  it('comes after 2 hard sessions of 3 and low energy', () => {
    expect(lighterWeekProposal(hard, tired, plan, TODAY)).toEqual({
      type: 'lighter_week',
      evidence: { sessions: 3, hardSessions: 2, averageEnergy: 2 },
    });
  });

  it('does not come with more energy, one hard session, few check-ins or a light week', () => {
    const fresh = [...tired, checkIn(2, { energy: 4 })];
    expect(lighterWeekProposal(hard, fresh, plan, TODAY)).toBeNull();
    expect(lighterWeekProposal(hard.slice(1), tired, plan, TODAY)).toBeNull();
    expect(lighterWeekProposal(hard, tired.slice(1), plan, TODAY)).toBeNull();
    expect(lighterWeekProposal(hard, tired, { ...plan, lightUntil: TODAY }, TODAY)).toBeNull();
  });

  it('has one third fewer sets until its last day', () => {
    expect([1, 2, 3, 4, 5, 6].map(lighterSets)).toEqual([1, 1, 2, 3, 3, 4]);
    expect(setsOn(TODAY, 3, { lightUntil: TODAY })).toBe(2);
    expect(setsOn(addDays(TODAY, 1), 3, { lightUntil: TODAY })).toBe(3);
  });
});

describe('FR-5.9 which one is proposed', () => {
  const evidence = { sessions: 3, hardSessions: 2, averageEnergy: 2 };
  const light: ProposedChange = { type: 'lighter_week', evidence };
  const calories: ProposedChange = {
    type: 'adjust_calories',
    fromKcal: 2000,
    toKcal: 1900,
    evidence: { goal: 'lose', trendChangeKg: 0, daysLogged: 19 },
  };

  it('is the first that is switched on and not decided lately, and none with 3 open', () => {
    const none = new Set<string>();
    expect(chooseProposal([light, calories], proposalTypes, 2, none)).toBe(light);
    expect(chooseProposal([light, calories], ['adjust_calories'], 0, none)).toBe(calories);
    expect(chooseProposal([light, calories], proposalTypes, 0, new Set(['lighter_week']))).toBe(
      calories,
    );
    expect(chooseProposal([light, calories], proposalTypes, 3, none)).toBeNull();
  });

  it('never moves calories by more than 300 at once', () => {
    expect(proposedChangeSchema.safeParse({ ...calories, toKcal: 1699 }).success).toBe(false);
  });
});
