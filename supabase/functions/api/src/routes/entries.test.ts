// The food diary (FR-1.11 to FR-1.14, FR-1.20, FR-1.22 to FR-1.30).
import { beforeEach, describe, expect, it } from 'vitest';
import { dayResponseSchema } from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { createFakeDeps, FAKE_NOW, TODAY } from '../testing/fake-deps.ts';
import { biryani, BIRYANI_ID, PLATE_ID } from '../testing/food-fixtures.ts';
import { giveFinishedProfile, workedExampleTarget } from '../testing/fixtures.ts';

let fake: ReturnType<typeof createFakeDeps>;
let app: ReturnType<typeof createApp>;
let now: Date;

beforeEach(() => {
  fake = createFakeDeps();
  now = FAKE_NOW;
  app = createApp({ ...fake.deps, now: () => now });
  giveFinishedProfile(fake.dataFor(fake.addUser('a').id));
  fake.addUser('b');
  fake.foods.save(BIRYANI_ID, null, biryani);
});

const as = (token: string) => (method: string, path: string, body?: unknown) =>
  call(app, method, path, body === undefined ? { token } : { token, body });
const a = as('a');
const b = as('b');

const newEntry = (changes: object = {}) => ({
  today: TODAY,
  id: crypto.randomUUID(),
  date: TODAY,
  meal: 'lunch',
  foodId: BIRYANI_ID,
  amount: { servingId: PLATE_ID, quantity: 1 },
  ...changes,
});
const log = async (changes: object = {}) =>
  (await a('POST', '/entries', newEntry(changes))).body.entry;
const day = async (date = TODAY) => (await a('GET', `/days/${date}`)).body;

describe('logging a food', () => {
  it('stores the serving, the weight and the calculated nutrients (FR-1.12 to FR-1.14)', async () => {
    expect(await log({ amount: { servingId: PLATE_ID, quantity: 1.5 } })).toMatchObject({
      foodName: 'Chicken biryani',
      servingName: '1 plate',
      quantity: 1.5,
      grams: 450,
      kcal: 720,
      proteinG: 36,
      carbsG: 90,
      fatG: 22.5,
    });
    expect(await log({ amount: { grams: 50 } })).toMatchObject({
      servingName: null,
      quantity: null,
      grams: 50,
      kcal: 80,
    });
  });

  it('T-13: ignores nutrients sent by the app', async () => {
    expect((await log({ kcal: 10, proteinG: 999 })).kcal).toBe(480);
  });

  it('saves an entry once when it is sent twice (P1-D-12)', async () => {
    const body = newEntry();
    const first = await a('POST', '/entries', body);
    const second = await a('POST', '/entries', body);
    expect(second).toEqual(first);
    expect((await day()).totals.kcal).toBe(480);
  });

  it('T-10: allows tomorrow and any past day, but not later', async () => {
    expect((await a('POST', '/entries', newEntry({ date: '2026-12-21' }))).status).toBe(200);
    expect((await a('POST', '/entries', newEntry({ date: '2025-01-01' }))).status).toBe(200);
    for (const date of ['2026-12-22', '2026-12-23']) {
      const res = await a('POST', '/entries', newEntry({ date }));
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('DATE_TOO_FAR');
    }
  });

  it('refuses an unknown food, a serving of another food, and more than 5 kg', async () => {
    const other = '3f0e8a52-6a1c-4c3e-9f57-0a6f1d2b3c4d';
    expect((await a('POST', '/entries', newEntry({ foodId: other }))).status).toBe(404);
    for (const [amount, field] of [
      [{ servingId: other, quantity: 1 }, 'amount.servingId'],
      [{ servingId: PLATE_ID, quantity: 17 }, 'amount.quantity'],
    ]) {
      const res = await a('POST', '/entries', newEntry({ amount }));
      expect(res.status).toBe(400);
      expect(res.body.error.field).toBe(field);
    }
  });
});

describe('the day view (FR-1.23 to FR-1.25)', () => {
  it('groups entries by meal, with subtotals, totals and the target', async () => {
    await log();
    await log({ meal: 'snacks', amount: { grams: 33 } });
    const view = dayResponseSchema.parse(await day());
    expect(view.meals.map((m) => [m.meal, m.totals.kcal, m.entries.length])).toEqual([
      ['breakfast', 0, 0],
      ['lunch', 480, 1],
      ['dinner', 0, 0],
      ['snacks', 53, 1],
    ]);
    expect(view.totals).toEqual({ kcal: 533, proteinG: 26.6, carbsG: 66.6, fatG: 16.7 });
    expect(view.target).toEqual({ kcal: 2220, proteinG: 160, carbsG: 256, fatG: 62 });
  });

  it('uses the target that applied on that day, and the first one before that (P1-D-10)', async () => {
    const { targets } = fake.dataFor('user-a');
    targets.push({ ...workedExampleTarget, validFrom: '2026-12-10', kcal: 2000 });
    expect((await day('2026-12-09')).target.kcal).toBe(2220);
    expect((await day('2026-12-10')).target.kcal).toBe(2000);
    expect((await day('2026-01-01')).target.kcal).toBe(2220);
  });

  it('refuses a date that does not exist', async () => {
    expect((await a('GET', '/days/2026-02-30')).status).toBe(400);
  });

  it("shows nothing of another user's day", async () => {
    await log();
    expect((await b('GET', `/days/${TODAY}`)).body.totals.kcal).toBe(0);
  });
});

describe('changing an entry (FR-1.27)', () => {
  it('changes the amount and the meal', async () => {
    const { id } = await log();
    const res = await a('PATCH', `/entries/${id}`, { meal: 'dinner', amount: { grams: 100 } });
    expect(res.body.entry).toMatchObject({ meal: 'dinner', servingName: null, kcal: 160 });
    expect((await day()).meals[2].entries).toEqual([res.body.entry]);
  });

  it('T-5: keeps using the nutrients from when it was logged', async () => {
    const { id } = await log();
    fake.foods.save(BIRYANI_ID, null, { ...biryani, per100g: { ...biryani.per100g, kcal: 500 } });
    expect((await day()).totals.kcal).toBe(480);
    const amount = { servingId: PLATE_ID, quantity: 2 };
    expect((await a('PATCH', `/entries/${id}`, { amount })).body.entry.kcal).toBe(960);
  });

  it('still works after the food was deleted (FR-1.18)', async () => {
    const custom = { name: 'Soup', per100g: biryani.per100g, servings: biryani.servings };
    const { food } = (await a('POST', '/foods', custom)).body;
    const { id } = await log({ foodId: food.id, amount: { grams: 200 } });
    await a('DELETE', `/foods/${food.id}`);
    expect((await day()).totals.kcal).toBe(320);
    const res = await a('PATCH', `/entries/${id}`, { amount: { grams: 100 } });
    expect(res.body.entry).toMatchObject({ foodId: null, foodName: 'Soup', kcal: 160 });
  });

  it("answers 404 for another user's entry", async () => {
    const { id } = await log();
    expect((await b('PATCH', `/entries/${id}`, { meal: 'dinner' })).status).toBe(404);
    expect((await b('DELETE', `/entries/${id}`)).status).toBe(404);
    expect((await b('POST', `/entries/${id}/restore`)).status).toBe(404);
  });
});

describe('deleting with Undo (FR-1.28, P1-D-2)', () => {
  it('T-9: brings the same entry back', async () => {
    const entry = await log();
    expect((await a('DELETE', `/entries/${entry.id}`)).status).toBe(200);
    expect((await day()).totals.kcal).toBe(0);
    expect((await a('PATCH', `/entries/${entry.id}`, { meal: 'dinner' })).status).toBe(404);
    expect((await a('POST', `/entries/${entry.id}/restore`)).body.entry).toEqual(entry);
    expect((await day()).meals[1].entries).toEqual([entry]);
  });

  it('is refused after 10 minutes', async () => {
    const { id } = await log();
    await a('DELETE', `/entries/${id}`);
    now = new Date(FAKE_NOW.getTime() + 10 * 60 * 1000 + 1);
    expect((await a('POST', `/entries/${id}/restore`)).status).toBe(404);
  });

  it('removes entries for good a day later, when the user deletes something else', async () => {
    const old = await log();
    const other = await log();
    await a('DELETE', `/entries/${old.id}`);
    now = new Date(FAKE_NOW.getTime() + 25 * 60 * 60 * 1000);
    await a('DELETE', `/entries/${other.id}`);
    const left = fake.dataFor('user-a').food.entries.map((saved) => saved.entry.id);
    expect(left).toEqual([other.id]);
  });
});

describe('recent foods and copying a meal', () => {
  it('T-11: lists each food once, with the amount used last', async () => {
    await log();
    await log({ amount: { servingId: PLATE_ID, quantity: 2 } });
    const { recent } = (await a('GET', '/foods/recent')).body;
    expect(recent).toMatchObject([
      { food: { id: BIRYANI_ID }, servingId: PLATE_ID, quantity: 2, grams: 600 },
    ]);
  });

  it('copies one meal from another day, with new ids (FR-1.22)', async () => {
    const original = await log({ date: '2026-12-19' });
    await log({ date: '2026-12-19', meal: 'dinner' });
    const body = { today: TODAY, fromDate: '2026-12-19', meal: 'lunch' };
    const { entries } = (await a('POST', `/days/${TODAY}/copy-meal`, body)).body;
    expect(entries).toEqual([{ ...original, id: expect.any(String), date: TODAY }]);
    expect(entries[0].id).not.toBe(original.id);
    expect((await day()).totals.kcal).toBe(480);
  });

  it('refuses copying to a day that is too far ahead', async () => {
    const body = { today: TODAY, fromDate: TODAY, meal: 'lunch' };
    expect((await a('POST', '/days/2026-12-22/copy-meal', body)).status).toBe(422);
  });
});
