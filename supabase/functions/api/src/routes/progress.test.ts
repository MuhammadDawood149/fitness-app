import { describe, expect, it } from 'vitest';
import { addDays, dayResponseSchema, weeklySummaryResponseSchema } from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { TODAY, createFakeDeps } from '../testing/fake-deps.ts';
import { giveFinishedProfile } from '../testing/fixtures.ts';

// TODAY is Sunday 2026-12-20.
const MONDAY = '2026-12-14';

function setup() {
  const fake = createFakeDeps();
  const app = createApp(fake.deps);
  const data = fake.dataFor(fake.addUser('a').id);
  giveFinishedProfile(data);
  fake.addUser('b');
  return {
    data,
    get: (path: string, token = 'a') => call(app, 'GET', path, { token }),
    send: (method: string, path: string, body: object, token = 'a') =>
      call(app, method, path, { token, body: { today: TODAY, ...body } }),
  };
}

const answers = {
  energy: 4,
  sleepHours: 7.5,
  sleepQuality: 4,
  mood: 3,
  note: null,
  symptoms: [],
  pains: [],
};
const pain = (level: number, bodyPart = 'knee') => ({
  bodyPart,
  side: 'left',
  level,
  duringWorkout: false,
  sessionId: null,
});
const entry = (date: string, kcal: number, proteinG = 100) => ({
  deletedAt: null,
  entry: {
    id: crypto.randomUUID(),
    date,
    meal: 'lunch' as const,
    foodId: null,
    foodName: 'Daal',
    servingId: null,
    servingName: null,
    quantity: null,
    grams: 100,
    per100g: { kcal, proteinG, carbsG: 0, fatG: 0 },
    kcal,
    proteinG,
    carbsG: 0,
    fatG: 0,
  },
});

describe('check-ins (FR-3.8 to FR-3.14)', () => {
  it('saves a day, and replaces it when it is sent again (T3-8)', async () => {
    const { send, get } = setup();
    const symptoms = [{ symptom: 'bloating', severity: 'mild' }];
    const first = await send('PUT', `/check-ins/${TODAY}`, { ...answers, symptoms });
    expect(first).toEqual({
      status: 200,
      body: { checkIn: { date: TODAY, ...answers, symptoms }, seeDoctor: false },
    });
    await send('PUT', `/check-ins/${TODAY}`, { ...answers, energy: 2 });
    const { body } = await get(`/check-ins?from=${MONDAY}&to=${TODAY}`);
    expect(body.checkIns).toEqual([{ date: TODAY, ...answers, energy: 2 }]);
  });

  it('T3-7: 7 days ago works, 8 days ago and tomorrow are refused', async () => {
    const { send, data } = setup();
    const save = (days: number) => send('PUT', `/check-ins/${addDays(TODAY, days)}`, answers);
    expect((await save(-7)).status).toBe(200);
    expect(await save(-8)).toMatchObject({
      status: 422,
      body: { error: { code: 'CHECK_IN_TOO_OLD', field: 'date' } },
    });
    expect(await save(1)).toMatchObject({ status: 422, body: { error: { code: 'DATE_TOO_FAR' } } });
    expect(data.progress.checkIns).toHaveLength(1);
  });

  it('T3-6: suggests a doctor for strong pain, or the same pain 3 times in a row', async () => {
    const { send } = setup();
    const save = (date: string, pains: object[]) =>
      send('PUT', `/check-ins/${date}`, { ...answers, pains });
    const suggested = async (date: string, pains: object[]) =>
      (await save(date, pains)).body.seeDoctor;
    expect(await suggested(addDays(TODAY, -6), [pain(8)])).toBe(true);
    expect(await suggested(addDays(TODAY, -5), [])).toBe(false);
    expect(await suggested(addDays(TODAY, -4), [pain(3)])).toBe(false);
    expect(await suggested(addDays(TODAY, -3), [pain(3), pain(2, 'elbow')])).toBe(false);
    expect(await suggested(addDays(TODAY, -2), [pain(3)])).toBe(true);
  });

  it('refuses a wrong answer and names it', async () => {
    const { send } = setup();
    const res = await send('PUT', `/check-ins/${TODAY}`, { ...answers, energy: 6 });
    expect(res).toMatchObject({ status: 400, body: { error: { field: 'energy' } } });
    expect((await send('PUT', '/check-ins/yesterday', answers)).status).toBe(400);
  });
});

describe('weight (FR-3.1 to FR-3.4)', () => {
  it('gives every weight, oldest first', async () => {
    const { send, get } = setup();
    await send('POST', '/weights', { weightKg: 79 });
    expect((await get('/progress/weight')).body.weights).toEqual([
      { date: '2026-12-01', weightKg: 80 },
      { date: TODAY, weightKg: 79 },
    ]);
  });

  it('a weight that waited on the phone gets its own day (NFR-3.3)', async () => {
    const { send, data } = setup();
    await send('POST', '/weights', { weightKg: 78, date: '2026-12-18' });
    expect(data.weights).toContainEqual({ entryDate: '2026-12-18', weightKg: 78 });
    expect(data.targets).toHaveLength(2); // it is the newest, so there is a new target

    await send('POST', '/weights', { weightKg: 90, date: '2026-12-10' });
    expect(data.weights).toHaveLength(3);
    expect(data.targets).toHaveLength(2); // an older one changes no target
    expect((await send('POST', '/weights', { weightKg: 78, date: '2026-12-21' })).status).toBe(400);
  });

  it('FR-7.3: the language is saved in the account, and changes no target', async () => {
    const { send, get, data } = setup();
    expect((await send('PATCH', '/profile', { language: 'ur' })).status).toBe(200);
    expect((await get(`/me?today=${TODAY}`)).body.profile.language).toBe('ur');
    expect(data.targets).toHaveLength(1);
    expect((await send('PATCH', '/profile', { language: 'fr' })).status).toBe(400);
  });

  it('T3-11: what Home shows of the weight is saved, and changes no target', async () => {
    const { send, get, data } = setup();
    expect((await send('PATCH', '/profile', { weightDisplay: 'trend' })).status).toBe(200);
    expect((await get(`/me?today=${TODAY}`)).body.profile.weightDisplay).toBe('trend');
    expect(data.targets).toHaveLength(1);
  });
});

describe('measurements and water (FR-3.5, FR-3.15)', () => {
  const none = { waist: null, hips: null, chest: null, neck: null, arm: null, thigh: null };

  it('one row per day, newest first', async () => {
    const { send } = setup();
    await send('POST', '/measurements', { ...none, date: MONDAY, waist: 82 });
    await send('POST', '/measurements', { ...none, date: TODAY, waist: 81.5 });
    const res = await send('POST', '/measurements', { ...none, date: TODAY, waist: 81.3, arm: 30 });
    expect(res.body.measurements).toEqual([
      { ...none, date: TODAY, waist: 81.3, arm: 30 },
      { ...none, date: MONDAY, waist: 82 },
    ]);
    const ahead = await send('POST', '/measurements', { ...none, date: '2026-12-21', waist: 81 });
    expect(ahead.status).toBe(422);
  });

  it('a new day starts at 0 glasses with the last goal (P3-D-6)', async () => {
    const { send, get } = setup();
    const water = async (date: string) => (await get(`/days/${date}`)).body.water;
    expect(await water(TODAY)).toEqual({ glasses: 0, goalGlasses: 8 });
    await send('PUT', '/water/2026-12-19', { glasses: 3, goalGlasses: 10 });
    expect(await water('2026-12-19')).toEqual({ glasses: 3, goalGlasses: 10 });
    expect(await water(TODAY)).toEqual({ glasses: 0, goalGlasses: 10 });
    expect((await send('PUT', `/water/${TODAY}`, { glasses: 31, goalGlasses: 8 })).status).toBe(
      400,
    );
  });

  it('the day says whether the check-in is done (FR-3.13)', async () => {
    const { send, get } = setup();
    const day = async () => dayResponseSchema.parse((await get(`/days/${TODAY}`)).body);
    expect((await day()).checkedIn).toBe(false);
    await send('PUT', `/check-ins/${TODAY}`, answers);
    expect((await day()).checkedIn).toBe(true);
  });
});

describe('streaks and the weekly summary (FR-3.16 to FR-3.18)', () => {
  it('counts both streaks', async () => {
    const { send, get, data } = setup();
    await send('PUT', `/check-ins/${TODAY}`, answers);
    data.food.entries.push(...[-3, -2, -2, -1].map((n) => entry(addDays(TODAY, n), 500)));
    expect((await get(`/streaks?today=${TODAY}`)).body).toEqual({
      food: { current: 3, longest: 3 },
      checkIn: { current: 1, longest: 1 },
    });
  });

  it('T3-3, T3-13: adds a week together', async () => {
    const { send, get, data } = setup();
    // Monday has two entries: together 1,800.
    data.food.entries.push(entry(MONDAY, 1000, 60), entry(MONDAY, 800, 40));
    for (const n of [1, 2, 3, 4]) data.food.entries.push(entry(addDays(MONDAY, n), 1700 + n * 40));
    data.workouts.plan = {
      id: 'plan',
      name: 'Plan',
      createdAt: '2026-12-01T00:00:00Z',
      lightUntil: null,
      days: [1, 3, 5].map((weekday) => ({ id: `${weekday}`, name: 'Day', weekday, exercises: [] })),
    };
    data.workouts.workouts = [1, 3, 5].map((n) => ({
      id: `${n}`,
      planDayId: null,
      name: 'Day',
      date: addDays(MONDAY, n),
      startedAt: '2026-12-15T10:00:00Z',
      finishedAt: n === 5 ? null : '2026-12-15T11:00:00Z',
      note: null,
      feel: null,
      sets: [],
    }));
    await send('POST', '/weights', { weightKg: 79 });
    await send('PUT', `/check-ins/${TODAY}`, answers);

    const { body } = await get(`/summaries/weekly?today=${TODAY}&week=${MONDAY}`);
    expect(weeklySummaryResponseSchema.parse(body).summary).toEqual({
      week: MONDAY,
      daysLogged: 5,
      averageKcal: 1800,
      averageTargetKcal: 2220,
      averageProteinG: 100,
      workoutsDone: 2,
      workoutsPlanned: 3,
      weightChangeKg: -0.1,
      checkIns: 1,
      averageEnergy: 4,
      averageSleepHours: 7.5,
      commonSymptom: null,
    });
  });

  it('lists the past weeks with something in them, newest first', async () => {
    const { get, data } = setup();
    for (const date of ['2026-12-20', '2026-12-13', '2026-12-09', '2026-11-18'])
      data.food.entries.push(entry(date, 500));
    expect((await get(`/summaries/weekly?today=${TODAY}`)).body.weeks).toEqual([
      '2026-12-07',
      '2026-11-16',
    ]);
    const wrong = await get(`/summaries/weekly?today=${TODAY}&week=${TODAY}`);
    expect(wrong).toMatchObject({ status: 400, body: { error: { field: 'week' } } });
  });
});

it('T3-9: user B gets nothing of user A', async () => {
  const { send, get } = setup();
  await send('PUT', `/check-ins/${TODAY}`, answers);
  await send('PUT', `/water/${TODAY}`, { glasses: 3, goalGlasses: 10 });
  expect((await get(`/check-ins?from=${MONDAY}&to=${TODAY}`, 'b')).body.checkIns).toEqual([]);
  expect((await get('/progress/weight', 'b')).body.weights).toEqual([]);
  expect((await get('/measurements', 'b')).body.measurements).toEqual([]);
  expect((await get(`/days/${TODAY}`, 'b')).body.water.glasses).toBe(0);
});
