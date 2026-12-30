import { describe, expect, it } from 'vitest';
import {
  addDays,
  suggestionsResponseSchema,
  type CheckIn,
  type Exercise,
  type ProposedChange,
} from '@easyfit/shared';
import { createApp } from '../app.ts';
import type { ProposalRow } from '../suggestions/suggestion-store.ts';
import { call } from '../testing/call.ts';
import { TODAY, createFakeDeps } from '../testing/fake-deps.ts';
import { giveFinishedProfile } from '../testing/fixtures.ts';

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const [SQUAT, PRESS, HINGE, CHANA, RICE] = [1, 2, 3, 4, 5].map(uuid) as [
  string,
  string,
  string,
  string,
  string,
];
const ago = (days: number) => addDays(TODAY, -days);
const range = (from: number, to: number) =>
  Array.from({ length: from - to + 1 }, (_, i) => from - i);

const exercise = (id: string, name: string, extra: Partial<Exercise> = {}): Exercise => ({
  id,
  name,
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
const entry = (days: number, foodId: string, foodName: string, kcal: number) => ({
  deletedAt: null,
  entry: {
    id: crypto.randomUUID(),
    date: ago(days),
    meal: 'lunch' as const,
    foodId,
    foodName,
    servingId: null,
    servingName: null,
    quantity: null,
    grams: 100,
    per100g: { kcal, proteinG: 1, carbsG: 0, fatG: 0 },
    kcal,
    proteinG: 1,
    carbsG: 0,
    fatG: 0,
  },
});
const checkIn = (days: number, extra: Partial<CheckIn> = {}): CheckIn => ({
  date: ago(days),
  energy: 4,
  sleepHours: 7,
  sleepQuality: 3,
  mood: 3,
  note: null,
  symptoms: [],
  pains: [],
  ...extra,
});

function setup() {
  const fake = createFakeDeps();
  const app = createApp(fake.deps);
  const data = fake.dataFor(fake.addUser('a').id);
  giveFinishedProfile(data);
  giveFinishedProfile(fake.dataFor(fake.addUser('b').id));
  data.gym = {
    trains: true,
    daysPerWeek: 3,
    experience: 'beginner',
    equipment: 'full_gym',
    planChoice: 'template',
    limitsNote: null,
  };
  fake.gym.exercises.push(
    { ownerId: null, exercise: exercise(SQUAT, 'Squat', { jointTags: ['knee'] }) },
    { ownerId: null, exercise: exercise(PRESS, 'Leg press', { jointTags: ['knee'] }) },
    { ownerId: null, exercise: exercise(HINGE, 'Deadlift', { primaryMuscle: 'hamstrings' }) },
  );
  data.workouts.plan = {
    id: uuid(90),
    name: 'Plan',
    createdAt: '2026-11-01T00:00:00Z',
    lightUntil: null,
    days: [1, 4].map((weekday) => ({
      id: uuid(90 + weekday),
      name: 'Legs',
      weekday,
      exercises: [{ exerciseId: SQUAT, sets: 3, repMin: 8, repMax: 12, restSeconds: 120 }],
    })),
  };

  const send = async (method: string, path: string, body: object = {}, token = 'a') => {
    const answer = await call(app, method, path, {
      token,
      ...(method === 'GET' ? {} : { body: { today: TODAY, ...body } }),
    });
    return {
      status: answer.status,
      code: (answer.body as { error?: { code: string } }).error?.code,
      view: () => suggestionsResponseSchema.parse(answer.body),
    };
  };
  const run = async () => (await send('POST', '/suggestions/run')).view();
  /** Puts an open proposal there, as a run would. */
  const propose = (change: ProposedChange, extra: Partial<ProposalRow> = {}) => {
    const row: ProposalRow = {
      id: crypto.randomUUID(),
      change,
      status: 'open',
      createdOn: TODAY,
      expiresOn: addDays(TODAY, 14),
      hiddenUntil: null,
      decidedOn: null,
      withdrawnReason: null,
      ...extra,
    };
    data.suggestions.proposals.unshift(row);
    return row.id;
  };

  // The three things the engine can find.
  const kneePain = (level = 4) => {
    data.workouts.workouts = [2, 5, 8].map((days) => ({
      id: uuid(100 + days),
      planDayId: null,
      name: 'Legs',
      date: ago(days),
      startedAt: `${ago(days)}T10:00:00Z`,
      finishedAt: `${ago(days)}T11:00:00Z`,
      note: null,
      feel: 4,
      sets: [
        {
          id: crypto.randomUUID(),
          exerciseId: SQUAT,
          setNumber: 1,
          weightKg: 40,
          reps: 8,
          seconds: null,
          completedAt: `${ago(days)}T10:10:00Z`,
        },
      ],
    }));
    const pain = { bodyPart: 'knee', side: null, level, duringWorkout: true, sessionId: null };
    data.progress.checkIns.push(
      ...[2, 5].map((days) => checkIn(days, { pains: [pain as CheckIn['pains'][number]] })),
    );
  };
  const chana = () => {
    data.food.entries.push(...range(27, 7).map((day) => entry(day, RICE, 'Rice', 2200)));
    data.food.entries.push(...range(27, 22).map((day) => entry(day, CHANA, 'Chana', 0)));
    data.progress.checkIns.push(
      ...range(27, 7).map((day) =>
        checkIn(day, {
          symptoms: [27, 26, 25, 22].includes(day)
            ? [{ symptom: 'bloating', severity: 'mild' }]
            : [],
        }),
      ),
    );
  };
  const flatWeight = () => {
    data.weights = range(30, 1).map((day) => ({ entryDate: ago(day), weightKg: 80 }));
    data.targets = [
      {
        validFrom: ago(60),
        kcal: 2300,
        proteinG: 1,
        carbsG: 1,
        fatG: 1,
        isCustom: true,
        formulaVersion: 1,
      },
    ];
    const free = range(21, 1).filter(
      (day) => !data.food.entries.some(({ entry: e }) => e.date === ago(day)),
    );
    data.food.entries.push(...free.map((day) => entry(day, RICE, 'Rice', 2300)));
  };
  return { data, send, run, propose, kneePain, chana, flatWeight };
}

const evidence = { sessions: 3, painSessions: 2 };
const swap: ProposedChange = {
  type: 'swap_exercise',
  fromExerciseId: SQUAT,
  toExerciseId: HINGE,
  bodyPart: 'knee',
  evidence,
};
const light: ProposedChange = {
  type: 'lighter_week',
  evidence: { sessions: 3, hardSessions: 2, averageEnergy: 2 },
};
const calories = (fromKcal: number, toKcal: number): ProposedChange => ({
  type: 'adjust_calories',
  fromKcal,
  toKcal,
  evidence: { goal: 'lose', trendChangeKg: 0, daysLogged: 20 },
});
const watch: ProposedChange = {
  type: 'watch_food',
  foodId: CHANA,
  foodName: 'Chana',
  symptom: 'bloating',
  evidence: { daysWith: 6, symptomWith: 5, daysWithout: 14, symptomWithout: 0 },
};

describe('the daily run (FR-5.1)', () => {
  it('T5-1: finds the food and proposes to watch it, with the counts', async () => {
    const { run, chana } = setup();
    chana();
    const { patterns, open } = await run();
    expect(patterns.map((p) => p.finding)).toEqual([
      expect.objectContaining({ foodId: CHANA, symptom: 'bloating', comparable: true }),
    ]);
    expect(open).toHaveLength(1);
    expect(open[0]?.change).toMatchObject({
      type: 'watch_food',
      foodName: 'Chana',
      evidence: { daysWith: 6, symptomWith: 5 },
    });
  });

  it('T5-4: proposes a leg exercise without the knee tag', async () => {
    const { run, kneePain } = setup();
    kneePain();
    expect((await run()).open[0]?.change).toEqual(swap);
  });

  it('T5-5: strong pain gives the advice, not a proposal', async () => {
    const { run, kneePain } = setup();
    kneePain(8);
    const { open, patterns } = await run();
    expect(open).toEqual([]);
    expect(patterns[0]?.finding).toMatchObject({ kind: 'exercise_pain', seeProfessional: true });
  });

  it('T5-13: proposes 100 kcal less, but never below the safety limit', async () => {
    const first = setup();
    first.flatWeight();
    expect((await first.run()).open[0]?.change).toMatchObject({ fromKcal: 2300, toKcal: 2200 });

    const second = setup();
    second.flatWeight();
    // 2,080 is the lowest for this profile (25% below what it uses), so 2,050 is refused.
    const [target] = second.data.targets;
    if (target) target.kcal = 2150;
    expect((await second.run()).open).toEqual([]);
  });

  it('T5-11: one new proposal a day, and never more than 3 open', async () => {
    const { run, data, kneePain, chana, flatWeight } = setup();
    kneePain();
    chana();
    flatWeight();
    const counts: number[] = [];
    const types: string[] = [];
    for (let day = 0; day < 3; day++) {
      if (data.suggestions.settings) data.suggestions.settings.lastRunOn = ago(1); // a new day
      const { open } = await run();
      counts.push(open.length);
      types.push(open[0]?.change.type ?? '');
      expect((await run()).open).toHaveLength(open.length); // again on the same day
    }
    expect(counts).toEqual([1, 2, 3]);
    expect(types).toEqual(['swap_exercise', 'watch_food', 'adjust_calories']);
  });

  it('does not add a fourth', async () => {
    const { run, propose, kneePain } = setup();
    propose(light);
    propose(watch);
    propose(calories(2220, 2120), { hiddenUntil: addDays(TODAY, 2) }); // put off, still open
    kneePain();
    const { open } = await run();
    expect(open.map((p) => p.change.type)).toEqual(['watch_food', 'lighter_week']);
  });

  it('does not propose the same again for 30 days', async () => {
    const { run, propose, kneePain, data } = setup();
    kneePain();
    propose(swap, { status: 'declined', decidedOn: ago(29) });
    expect((await run()).open).toEqual([]);
    const [row] = data.suggestions.proposals;
    if (row) row.decidedOn = ago(30);
    if (data.suggestions.settings) data.suggestions.settings.lastRunOn = ago(1);
    expect((await run()).open).toHaveLength(1);
  });

  it('T5-12, FR-5.17: does nothing when it is off, and leaves out a type that is off', async () => {
    const { send, run, kneePain, data } = setup();
    kneePain();
    const types = ['lighter_week', 'watch_food', 'adjust_calories'];
    await send('PUT', '/suggestions/settings', { enabled: false, types });
    expect(await run()).toMatchObject({ open: [], patterns: [], settings: { enabled: false } });
    expect(data.suggestions.patterns).toEqual([]);
    await send('PUT', '/suggestions/settings', { enabled: true, types });
    const on = await run();
    expect(on.open).toEqual([]);
    expect(on.patterns).toHaveLength(1);
  });

  it('NFR-5.1: changes nothing by itself', async () => {
    const { run, data, kneePain, chana, flatWeight } = setup();
    kneePain();
    chana();
    flatWeight();
    const everythingElse = () => ({ ...data, suggestions: null });
    const before = structuredClone(everythingElse());
    await run();
    expect(everythingElse()).toEqual(before);
    expect(data.suggestions.watched).toEqual([]);
  });
});

describe('patterns', () => {
  it('FR-5.3: "not related" hides it for 30 days, with its proposal', async () => {
    const { send, run, chana, data } = setup();
    chana();
    const [pattern] = (await run()).patterns;
    data.suggestions.proposals = [];
    const after = await send('POST', `/patterns/${pattern?.id}/dismiss`);
    expect(after.view().patterns).toEqual([]);
    if (data.suggestions.settings) data.suggestions.settings.lastRunOn = ago(1);
    expect(await run()).toMatchObject({ patterns: [], open: [] });
    expect((await send('POST', `/patterns/${uuid(77)}/dismiss`)).code).toBe('SUGGESTION_NOT_FOUND');
  });

  it('FR-5.15: a try the user starts is compared when it is over', async () => {
    const { send, chana, data } = setup();
    chana();
    const [chanaEntry] = data.food.entries.filter(({ entry: e }) => e.foodId === CHANA);
    expect(chanaEntry).toBeDefined();
    data.suggestions.watched = [
      {
        foodId: CHANA,
        foodName: 'Chana',
        symptom: 'bloating',
        startedOn: ago(20),
        tryUntil: ago(14),
      },
    ];
    const { watched } = (await send('GET', `/suggestions?today=${TODAY}`)).view();
    expect(watched[0]?.result).toEqual({
      before: { days: 7, withSymptom: 4 },
      during: { days: 7, withSymptom: 0 },
      daysEaten: 0,
    });
    expect((await send('DELETE', `/watched-foods/${CHANA}`)).view().watched).toEqual([]);
    const unknown = await send('PUT', `/watched-foods/${uuid(77)}`, { symptom: 'bloating' });
    expect(unknown.code).toBe('FOOD_NOT_FOUND');
  });
});

describe('answers', () => {
  it('T5-6: approve swaps it everywhere in the plan, undo restores exactly that', async () => {
    const { send, propose, data } = setup();
    const id = propose(swap);
    const before = structuredClone(data.workouts.plan);
    const approved = (await send('POST', `/proposals/${id}/approve`)).view();
    expect(approved.decided[0]).toMatchObject({ id, status: 'applied', canUndo: true });
    const used = data.workouts.plan?.days.flatMap((day) => day.exercises.map((e) => e.exerciseId));
    expect(used).toEqual([HINGE, HINGE]);
    // A second tap has no extra effect.
    expect((await send('POST', `/proposals/${id}/approve`)).view()).toEqual(approved);

    const undone = (await send('POST', `/proposals/${id}/undo`)).view();
    expect(undone.decided[0]).toMatchObject({ status: 'undone', canUndo: false });
    expect(data.workouts.plan).toEqual(before);
  });

  it('refuses to undo what was changed again, or after 30 days', async () => {
    const { send, propose, data } = setup();
    const id = propose(swap);
    await send('POST', `/proposals/${id}/approve`);
    const place = data.workouts.plan?.days[0]?.exercises[0];
    if (place) place.exerciseId = PRESS;
    expect((await send('POST', `/proposals/${id}/undo`)).code).toBe('CANNOT_UNDO');
    const old = propose(light, { status: 'applied', decidedOn: ago(31) });
    expect((await send('POST', `/proposals/${old}/undo`)).code).toBe('CANNOT_UNDO');
  });

  it('FR-5.7: withdraws a swap that no longer fits', async () => {
    const { send, propose, data } = setup();
    if (data.gym) data.gym.equipment = 'bodyweight';
    const id = propose(swap);
    const { decided } = (await send('POST', `/proposals/${id}/approve`)).view();
    expect(decided[0]).toMatchObject({ status: 'withdrawn', withdrawnReason: 'changed' });
  });

  it('sets a custom target, and undo brings back the calculated one', async () => {
    const { send, propose, data } = setup();
    const id = propose(calories(2220, 2120));
    await send('POST', `/proposals/${id}/approve`);
    expect(data.targets.at(-1)).toMatchObject({ validFrom: TODAY, kcal: 2120, isCustom: true });
    await send('POST', `/proposals/${id}/undo`);
    expect(data.targets.at(-1)).toMatchObject({ kcal: 2220, proteinG: 160, isCustom: false });
  });

  it('T5-7, NFR-5.2: never makes a target that is not safe or not what was shown', async () => {
    const { send, propose, data } = setup();
    const before = structuredClone(data.targets);
    const unsafe = propose(calories(2220, 2000)); // below 2,080
    const first = (await send('POST', `/proposals/${unsafe}/approve`)).view();
    expect(first.decided[0]).toMatchObject({ status: 'withdrawn', withdrawnReason: 'unsafe' });
    const stale = propose(calories(2400, 2300));
    const second = (await send('POST', `/proposals/${stale}/approve`)).view();
    expect(second.decided[0]).toMatchObject({ status: 'withdrawn', withdrawnReason: 'changed' });
    expect(data.targets).toEqual(before);
  });

  it('NFR-5.2: undo does not bring back a target that is no longer safe', async () => {
    const { send, propose, data } = setup();
    const id = propose(calories(2220, 2370));
    await send('POST', `/proposals/${id}/approve`);
    data.weights = [{ entryDate: TODAY, weightKg: 110 }]; // uses far more now
    expect((await send('POST', `/proposals/${id}/undo`)).code).toBe('TOO_FAR_BELOW_TDEE');
  });

  it('starts a lighter week of 7 days, and a 7-day try', async () => {
    const { send, propose, data } = setup();
    await send('POST', `/proposals/${propose(light)}/approve`);
    expect(data.workouts.plan?.lightUntil).toBe(addDays(TODAY, 6));
    expect(data.workouts.plan?.days[0]?.exercises[0]?.sets).toBe(3); // the plan itself stays
    const { watched } = (await send('POST', `/proposals/${propose(watch)}/approve`)).view();
    expect(watched).toEqual([
      {
        foodId: CHANA,
        foodName: 'Chana',
        symptom: 'bloating',
        startedOn: TODAY,
        tryUntil: addDays(TODAY, 6),
        result: null,
      },
    ]);
  });

  it('declines, puts off for 3 days and expires (FR-5.5, FR-5.8)', async () => {
    const { send, propose, data } = setup();
    const id = propose(light);
    expect((await send('POST', `/proposals/${id}/later`)).view().open).toEqual([]);
    const [row] = data.suggestions.proposals;
    expect(row?.hiddenUntil).toBe(addDays(TODAY, 3));
    if (row) row.hiddenUntil = TODAY;
    expect((await send('GET', `/suggestions?today=${TODAY}`)).view().open).toHaveLength(1);
    const { decided } = (await send('POST', `/proposals/${id}/decline`)).view();
    expect(decided[0]).toMatchObject({ status: 'declined', decidedOn: TODAY });
    expect((await send('POST', `/proposals/${id}/approve`)).code).toBe('SUGGESTION_CLOSED');
    expect(data.workouts.plan?.lightUntil).toBeNull();

    const old = propose(light, { createdOn: ago(15), expiresOn: ago(1) });
    const view = (await send('GET', `/suggestions?today=${TODAY}`)).view();
    expect(view.open).toEqual([]);
    expect(view.decided[0]).toMatchObject({ id: old, status: 'expired', decidedOn: ago(1) });
    expect((await send('POST', `/proposals/${old}/approve`)).code).toBe('SUGGESTION_CLOSED');
  });

  it("T5-15: user B can't see or answer A's", async () => {
    const { send, propose, data } = setup();
    const id = propose(light);
    const b = (await send('GET', `/suggestions?today=${TODAY}`, {}, 'b')).view();
    expect(b).toMatchObject({ open: [], decided: [], patterns: [], watched: [] });
    expect((await send('POST', `/proposals/${id}/approve`, {}, 'b')).code).toBe(
      'SUGGESTION_NOT_FOUND',
    );
    expect(data.workouts.plan?.lightUntil).toBeNull();
  });
});
