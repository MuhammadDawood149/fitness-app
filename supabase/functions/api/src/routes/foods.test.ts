// Food routes: custom foods, favourites, recent foods and admin rights (FR-1.6 to FR-1.21).
import { beforeEach, describe, expect, it } from 'vitest';
import {
  foodResponseSchema,
  foodsResponseSchema,
  systemFoodsResponseSchema,
} from '@easyfit/shared';
import { createApp } from '../app.ts';
import { call } from '../testing/call.ts';
import { createFakeDeps } from '../testing/fake-deps.ts';
import { biryani, BIRYANI_ID } from '../testing/food-fixtures.ts';

let fake: ReturnType<typeof createFakeDeps>;
let app: ReturnType<typeof createApp>;

const shake = {
  name: 'Protein shake',
  per100g: { kcal: 100, proteinG: 20, carbsG: 5, fatG: 1 },
  servings: [{ name: '1 glass', grams: 250, isDefault: true }],
};

beforeEach(() => {
  fake = createFakeDeps();
  app = createApp(fake.deps);
  fake.addUser('a');
  fake.addUser('b');
  fake.addUser('boss', { isAdmin: true });
  fake.foods.save(BIRYANI_ID, null, biryani);
});

const as = (token: string) => (method: string, path: string, body?: unknown) =>
  call(app, method, path, body === undefined ? { token } : { token, body });
const a = as('a');
const b = as('b');
const boss = as('boss');

describe('reading foods', () => {
  it('searches, and sends every field the shared schema promises', async () => {
    const res = await a('GET', '/foods/search?q=biryani');
    expect(foodsResponseSchema.parse(res.body).foods).toMatchObject([
      { name: 'Chicken biryani', isCustom: false, isEstimate: true },
    ]);
  });

  it('needs 2 characters, and says which field is wrong (FR-1.7)', async () => {
    const res = await a('GET', '/foods/search?q=b');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({ code: 'VALIDATION', field: 'q' });
  });

  it('answers 404 for an unknown id, and for something that is no id at all', async () => {
    for (const id of ['3f0e8a52-6a1c-4c3e-9f57-0a6f1d2b3c4d', 'nonsense']) {
      const res = await a('GET', `/foods/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('FOOD_NOT_FOUND');
    }
  });

  it('needs a sign-in token', async () => {
    expect((await call(app, 'GET', '/foods/search?q=biryani')).status).toBe(401);
  });
});

describe('custom foods (FR-1.16 to FR-1.19)', () => {
  it('creates one that only its owner sees (T-7)', async () => {
    const created = await a('POST', '/foods', shake);
    expect(created.status).toBe(200);
    const { food } = foodResponseSchema.parse(created.body);
    expect(food).toMatchObject({ ...shake, isCustom: true, source: 'user', isEstimate: false });

    expect((await a('GET', '/foods/mine')).body.foods).toEqual([food]);
    expect((await b('GET', '/foods/mine')).body.foods).toEqual([]);
    expect((await b('GET', '/foods/search?q=shake')).body.foods).toEqual([]);
    expect((await b('GET', `/foods/${food.id}`)).status).toBe(404);
  });

  it('T-6: accepts calories that do not match the macros; only the app warns', async () => {
    const odd = { ...shake, per100g: { kcal: 100, proteinG: 20, carbsG: 20, fatG: 10 } };
    expect((await a('POST', '/foods', odd)).status).toBe(200);
  });

  it('changes and deletes only your own', async () => {
    const { id } = (await a('POST', '/foods', shake)).body.food;
    const renamed = { ...shake, name: 'Banana shake' };

    expect((await b('PATCH', `/foods/${id}`, renamed)).status).toBe(404);
    expect((await b('DELETE', `/foods/${id}`)).status).toBe(404);
    expect((await a('PATCH', `/foods/${id}`, renamed)).body.food.name).toBe('Banana shake');
    expect((await a('DELETE', `/foods/${id}`)).body).toEqual({ done: true });
    expect((await a('GET', `/foods/${id}`)).status).toBe(404);
  });

  it('cannot change or delete a system food', async () => {
    expect((await a('PATCH', `/foods/${BIRYANI_ID}`, shake)).status).toBe(404);
    expect((await a('DELETE', `/foods/${BIRYANI_ID}`)).status).toBe(404);
    expect((await a('GET', `/foods/${BIRYANI_ID}`)).body.food.name).toBe('Chicken biryani');
  });
});

describe('favourites (FR-1.21)', () => {
  it('adds once, lists and removes', async () => {
    expect((await a('PUT', `/favourites/${BIRYANI_ID}`)).status).toBe(200);
    expect((await a('PUT', `/favourites/${BIRYANI_ID}`)).status).toBe(200);
    expect((await a('GET', '/favourites')).body.foods).toHaveLength(1);
    expect((await b('GET', '/favourites')).body.foods).toEqual([]);
    await a('DELETE', `/favourites/${BIRYANI_ID}`);
    expect((await a('GET', '/favourites')).body.foods).toEqual([]);
  });

  it("cannot be another user's food", async () => {
    const { id } = (await a('POST', '/foods', shake)).body.food;
    expect((await b('PUT', `/favourites/${id}`)).status).toBe(404);
  });
});

describe('system foods (FR-1.6)', () => {
  const system = { ...shake, name: 'Daal', source: 'team estimate', isEstimate: true };

  it('are refused for normal users', async () => {
    const res = await a('POST', '/admin/foods', system);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    expect((await a('PATCH', `/admin/foods/${BIRYANI_ID}`, system)).status).toBe(403);
  });

  it('can be added and hidden by an admin, and then everyone sees the change', async () => {
    const { id } = (await boss('POST', '/admin/foods', system)).body.food;
    expect((await a('GET', '/foods/search?q=daal')).body.foods).toHaveLength(1);
    await boss('PATCH', `/admin/foods/${id}`, { ...system, isHidden: true });
    expect((await a('GET', '/foods/search?q=daal')).body.foods).toEqual([]);
  });

  it('are sent as one list, and only again after a change (P1-D-38)', async () => {
    await a('POST', '/foods', shake); // nobody's custom food is in it
    await boss('POST', '/admin/foods', { ...system, name: 'Hidden', isHidden: true });
    const first = systemFoodsResponseSchema.parse((await a('GET', '/foods/system')).body);
    expect(first.foods).toMatchObject([{ name: 'Chicken biryani', aliases: [] }]);

    const known = `/foods/system?version=${encodeURIComponent(first.version)}`;
    expect((await a('GET', known)).body).toEqual({ version: first.version, foods: null });
    await boss('POST', '/admin/foods', { ...system, aliases: ['dal'] });
    const second = (await a('GET', known)).body;
    expect(second.version).not.toBe(first.version);
    expect(second.foods).toHaveLength(2);
    expect(second.foods[1]).toMatchObject({ name: 'Daal', aliases: ['dal'] });
  });

  it("do not include another user's custom food, even for an admin", async () => {
    const { id } = (await a('POST', '/foods', shake)).body.food;
    expect((await boss('PATCH', `/admin/foods/${id}`, system)).status).toBe(404);
  });
});
