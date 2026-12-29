// Gym routes: exercises, templates, the suggested plan, changing a plan, and workouts
// (FR-2.1 to FR-2.24; T2-1 to T2-3, T2-7, T2-11, T2-12).
import { beforeEach, describe, expect, it } from 'vitest';
import {
  exerciseHistoryResponseSchema,
  exercisesResponseSchema,
  newRecords,
  planResponseSchema,
  progressResponseSchema,
  suggestionResponseSchema,
  templateResponseSchema,
  templatesResponseSchema,
  workoutDetailResponseSchema,
  workoutResponseSchema,
  type Equipment,
  type Exercise,
  type Experience,
  type Split,
} from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { createFakeDeps, TODAY } from '../testing/fake-deps.ts';

const BENCH = '41111111-1111-4111-8111-111111111111';
const PLANK = '42222222-2222-4222-8222-222222222222';
const NOBODY = '49999999-9999-4999-8999-999999999999';
const WORKOUT = '61111111-1111-4111-8111-111111111111';

let fake: ReturnType<typeof createFakeDeps>;
let app: ReturnType<typeof createApp>;

const exercise = (id: string, name: string, changes: Partial<Exercise>): Exercise => ({
  id,
  name,
  isCustom: false,
  isHidden: false,
  primaryMuscle: 'chest',
  secondaryMuscles: [],
  equipmentLevels: ['full_gym'],
  type: 'weight_reps',
  loadType: 'barbell',
  howTo: ['Lift.'],
  jointTags: [],
  ...changes,
});
const bench = { exerciseId: BENCH, sets: 3, repMin: 6, repMax: 10, restSeconds: 120 };
const plank = { exerciseId: PLANK, sets: 3, repMin: 20, repMax: 40, restSeconds: 90 };

function addTemplate(split: Split, days: number, equipment: Equipment) {
  for (const level of ['beginner', 'intermediate'] as const) {
    fake.gym.templates.push({
      id: crypto.randomUUID(),
      name: `${equipment} ${split}`,
      description: 'test',
      split,
      daysPerWeek: days,
      equipment,
      level,
      days: Array.from({ length: days }, (_, i) => ({ name: `Day ${i + 1}`, exercises: [bench] })),
    });
  }
}

beforeEach(() => {
  fake = createFakeDeps();
  app = createApp(fake.deps);
  fake.addUser('a');
  fake.addUser('b');
  fake.gym.exercises.push(
    { ownerId: null, exercise: exercise(BENCH, 'Bench press', {}) },
    {
      ownerId: null,
      exercise: exercise(PLANK, 'Plank', { type: 'timed', loadType: 'bodyweight' }),
    },
  );
  addTemplate('full_body', 3, 'full_gym');
  addTemplate('upper_lower', 4, 'full_gym');
  addTemplate('upper_lower', 4, 'home_dumbbells');
});

const as = (token: string) => (method: string, path: string, body?: unknown) =>
  call(app, method, path, body === undefined ? { token } : { token, body });
const a = as('a');
const b = as('b');

describe('exercises', () => {
  const custom = {
    name: 'My row',
    primaryMuscle: 'back',
    equipmentLevels: ['full_gym'],
    type: 'weight_reps',
    loadType: 'machine',
  };

  it('sends the library, and a custom exercise only to its owner (FR-2.3)', async () => {
    const created = await a('POST', '/exercises', custom);
    expect(created.body.exercise).toMatchObject({ ...custom, isCustom: true });
    const mine = exercisesResponseSchema.parse((await a('GET', '/exercises')).body).exercises;
    expect(mine.map((e) => e.name)).toEqual(['Bench press', 'Plank', 'My row']);
    expect((await b('GET', '/exercises')).body.exercises).toHaveLength(2);
  });

  it('refuses a load that does not fit the type', async () => {
    for (const change of [{ loadType: 'bodyweight' }, { type: 'timed' }, { name: ' ' }])
      expect((await a('POST', '/exercises', { ...custom, ...change })).status).toBe(400);
  });

  it('needs a sign-in token', async () => {
    expect((await call(app, 'GET', '/exercises')).status).toBe(401);
  });
});

describe('templates and the suggested plan', () => {
  const answer = (daysPerWeek: number, experience: Experience, equipment: Equipment) => {
    const more = { planChoice: 'suggest' as const, limitsNote: null };
    fake.dataFor('user-a').gym = { trains: true, daysPerWeek, experience, equipment, ...more };
  };

  it('filters by days and equipment (FR-2.5)', async () => {
    const all = templatesResponseSchema.parse((await a('GET', '/templates')).body);
    expect(all.templates).toHaveLength(6);
    const some = await a('GET', '/templates?days=4&equipment=home_dumbbells');
    expect(some.body.templates).toHaveLength(2);
    expect((await a('GET', '/templates?days=9')).status).toBe(400);

    const one = await a('GET', `/templates/${all.templates[0]?.id}`);
    expect(templateResponseSchema.parse(one.body).template.days).toHaveLength(3);
    expect((await a('GET', `/templates/${NOBODY}`)).body.error.code).toBe('TEMPLATE_NOT_FOUND');
  });

  it.each<[string, number, Experience, Equipment, Split, number, boolean]>([
    ['T2-1', 3, 'beginner', 'full_gym', 'full_body', 3, false],
    ['T2-2', 6, 'beginner', 'full_gym', 'upper_lower', 4, true],
    ['T2-3', 5, 'intermediate', 'home_dumbbells', 'upper_lower', 4, true],
  ])('%s: suggests for %i days, %s, %s', async (_id, days, level, equipment, split, n, fewer) => {
    answer(days, level, equipment);
    const res = await a('GET', '/plans/suggestion');
    expect(suggestionResponseSchema.parse(res.body)).toMatchObject({
      template: { split, daysPerWeek: n, equipment, level },
      fewerDays: fewer,
    });
  });

  it('asks for the gym answers first', async () => {
    expect((await a('GET', '/plans/suggestion')).body.error.code).toBe('GYM_ANSWERS_MISSING');
  });
});

describe('the plan', () => {
  const newPlan = async (weekdays = [1, 3, 5]) => {
    const templateId = fake.gym.templates[0]?.id;
    return a('POST', '/plans', { templateId, weekdays });
  };

  it('is a copy of a template on the chosen weekdays (FR-2.7, FR-2.10)', async () => {
    expect((await a('GET', '/plans/active')).body).toEqual({ plan: null });
    const { plan } = planResponseSchema.parse((await newPlan()).body);
    expect(plan?.days.map((day) => day.weekday)).toEqual([1, 3, 5]);
    expect((await a('GET', '/plans/active')).body.plan).toEqual(plan);
    expect((await b('GET', '/plans/active')).body.plan).toBeNull();
  });

  it('needs one different weekday for each day', async () => {
    for (const weekdays of [
      [1, 3],
      [1, 1, 3],
      [1, 3, 8],
    ])
      expect((await newPlan(weekdays)).status).toBe(400);
    const unknown = await a('POST', '/plans', { templateId: NOBODY, weekdays: [1] });
    expect(unknown.status).toBe(404);
  });

  it('can be changed: days, exercises and weekdays (FR-2.8)', async () => {
    const { plan } = (await newPlan()).body;
    const days = [
      { id: plan.days[1].id, name: 'Push', weekday: 2, exercises: [bench, plank] },
      { name: 'Extra', weekday: null, exercises: [] },
    ];
    const res = await a('PATCH', `/plans/${plan.id}`, { name: 'Mine', days });
    expect(planResponseSchema.parse(res.body).plan).toMatchObject({ name: 'Mine', days });
  });

  it('refuses what does not belong in it', async () => {
    const { plan } = (await newPlan()).body;
    const change = (day: object, user = a) =>
      user('PATCH', `/plans/${plan.id}`, {
        name: 'x',
        days: [{ name: 'x', weekday: 1, exercises: [], ...day }],
      });
    expect((await change({ id: NOBODY })).status).toBe(400);
    expect((await change({ exercises: [{ ...bench, exerciseId: NOBODY }] })).status).toBe(404);
    expect((await change({ exercises: [{ ...bench, repMin: 11 }] })).status).toBe(400);
    expect((await change({ exercises: [{ ...bench, repMax: 101 }] })).body.error.field).toBe(
      'repMax',
    );
    expect((await change({ exercises: [{ ...plank, repMax: 120 }] })).status).toBe(200);
    expect((await change({}, b)).body.error.code).toBe('PLAN_NOT_FOUND');
  });
});

describe('workouts', () => {
  const set = (n: number, changes: object = {}) => ({
    id: `6222222${n}-2222-4222-8222-222222222222`,
    exerciseId: BENCH,
    setNumber: n,
    weightKg: 60,
    reps: 4,
    seconds: null,
    completedAt: `${TODAY}T08:0${n}:00Z`,
    ...changes,
  });
  const workout = (changes: object = {}) => ({
    today: TODAY,
    planDayId: null,
    name: 'Push',
    date: TODAY,
    startedAt: `${TODAY}T08:00:00Z`,
    finishedAt: `${TODAY}T08:45:00Z`,
    note: null,
    feel: null,
    sets: [set(1)],
    ...changes,
  });
  const put = (changes: object = {}, id = WORKOUT) => a('PUT', `/sessions/${id}`, workout(changes));

  it('T2-7: saves a whole workout once, however often it is sent', async () => {
    const first = await put({ sets: [set(1), set(2)] });
    expect(first.status).toBe(200);
    expect(workoutResponseSchema.parse(first.body).workout.sets).toHaveLength(2);
    expect((await put({ sets: [set(1), set(2)] })).body).toEqual(first.body);
    const list = await a('GET', `/sessions?from=${TODAY}&to=${TODAY}`);
    expect(list.body.workouts).toEqual([first.body.workout]);
  });

  it('changes a past workout, and deletes it (FR-2.20, FR-2.21)', async () => {
    await put({ sets: [set(1), set(2)] });
    const changed = await put({ sets: [set(2, { reps: 9 })], feel: 4, note: 'Good' });
    expect(changed.body.workout).toMatchObject({ feel: 4, note: 'Good', sets: [{ reps: 9 }] });
    expect((await a('DELETE', `/sessions/${WORKOUT}`)).body).toEqual({ done: true });
    expect((await a('GET', `/sessions/${WORKOUT}`)).body.error.code).toBe('WORKOUT_NOT_FOUND');
  });

  it('refuses numbers that do not fit the exercise (FR-2.15)', async () => {
    const timed = { exerciseId: PLANK, weightKg: null, reps: null, seconds: 30 };
    expect((await put({ sets: [set(1, timed)] })).status).toBe(200);
    for (const wrong of [
      { reps: null },
      { weightKg: null },
      { seconds: 30 },
      { ...timed, seconds: null },
      { ...timed, reps: 5 },
      { weightKg: 501 },
    ])
      expect((await put({ sets: [set(1, wrong)] })).status, JSON.stringify(wrong)).toBe(400);
    expect((await put({ sets: [set(1, { exerciseId: NOBODY })] })).status).toBe(404);
  });

  it('refuses impossible times and dates', async () => {
    expect((await put({ finishedAt: `${TODAY}T07:00:00Z` })).status).toBe(400);
    expect((await put({ sets: [set(1), set(1)] })).status).toBe(400);
    expect((await put({ date: '2026-12-22' })).body.error.code).toBe('DATE_TOO_FAR');
    expect((await a('GET', '/sessions?from=2026-01-01&to=2026-12-20')).status).toBe(400);
  });

  it('T2-11: sends what is needed for hints and records', async () => {
    await put({}); // 60 kg × 4
    const earlier = await a('GET', '/exercises/progress');
    expect(progressResponseSchema.parse(earlier.body).progress).toEqual([
      {
        exerciseId: BENCH,
        lastDate: TODAY,
        last: [{ weightKg: 60, reps: 4, seconds: null }],
        secondLast: [],
        bests: { oneRepMaxKg: 68, heaviestKg: 60, repsAt: { '60': 4 } },
      },
    ]);

    const second = '63333333-3333-4333-8333-333333333333';
    const later = { startedAt: `${TODAY}T18:00:00Z`, finishedAt: `${TODAY}T18:45:00Z` };
    await put({ ...later, sets: [set(3, { reps: 5 })] }, second);
    const detail = await a('GET', `/sessions/${second}`);
    const { workout: done, progressBefore } = workoutDetailResponseSchema.parse(detail.body);
    const before = progressBefore[0]?.bests;
    expect(before && newRecords(before, done.sets)).toContainEqual({ kind: 'one_rep_max', kg: 70 });

    const history = await a('GET', `/exercises/${BENCH}/history`);
    expect(
      exerciseHistoryResponseSchema.parse(history.body).workouts.map((w) => w.sets[0]?.reps),
    ).toEqual([5, 4]);
  });

  it('does not count a workout that is still going on', async () => {
    await put({ finishedAt: null });
    expect((await a('GET', '/exercises/progress')).body).toEqual({ progress: [] });
    expect((await a('GET', `/exercises/${BENCH}/history`)).body).toEqual({ workouts: [] });
  });

  it("T2-12: user B sees nothing of user A's workouts", async () => {
    await put();
    expect((await b('GET', `/sessions/${WORKOUT}`)).status).toBe(404);
    expect((await b('DELETE', `/sessions/${WORKOUT}`)).status).toBe(404);
    expect((await b('GET', `/sessions?from=${TODAY}&to=${TODAY}`)).body.workouts).toEqual([]);
    expect((await b('GET', '/exercises/progress')).body.progress).toEqual([]);
  });
});
