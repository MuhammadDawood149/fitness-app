// Foods: search, recent, custom foods, favourites, and system foods for admins (FR-1.1 to FR-1.10,
// FR-1.16 to FR-1.21).
import type { Context } from 'hono';
import {
  customFoodRequestSchema,
  foodSearchQuerySchema,
  recentFoodsQuerySchema,
  systemFoodsQuerySchema,
  systemFoodRequestSchema,
  type CustomFoodRequest,
  type DoneResponse,
  type Food,
  type FoodResponse,
  type FoodsResponse,
  type RecentFoodsResponse,
  type SystemFoodRequest,
  type SystemFoodsResponse,
} from '@easyfit/shared';
import type { Store } from '../deps.ts';
import type { App, Env } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import { idParam, readBody, readQuery } from '../validate.ts';

const foodNotFound = () => new ApiFailure(404, 'FOOD_NOT_FOUND', 'This food does not exist.');

/** The food, or 404. Another user's custom food looks exactly like one that doesn't exist (T-7). */
export async function findFood(store: Store, id: string | null): Promise<Food> {
  const food = id === null ? null : await store.getFood(id);
  if (!food) throw foodNotFound();
  return food;
}

/** What a custom food can't choose for itself. */
const asCustom = (food: CustomFoodRequest): SystemFoodRequest => ({
  ...food,
  aliases: [],
  fibreG: null,
  sugarG: null,
  sodiumMg: null,
  source: 'user',
  isEstimate: false,
  isHidden: false,
});

async function save(store: Store, id: string | null, isSystem: boolean, food: SystemFoodRequest) {
  const savedId = await store.saveFood(id, isSystem, food);
  return findFood(store, savedId);
}

function requireAdmin(c: Context<Env>) {
  if (!c.var.user.isAdmin) {
    throw new ApiFailure(403, 'FORBIDDEN', 'Only admins can change system foods.');
  }
}

export function foodRoutes(app: App) {
  // The fixed paths come before /foods/:id, or "search" would be read as an id.
  app.get('/foods/search', async (c) => {
    const { q, limit } = readQuery(c, foodSearchQuerySchema);
    return c.json<FoodsResponse>({ foods: await c.var.store.searchFoods(q, limit) });
  });

  // The whole food list, so the phone can search by itself (NFR-1.1, P1-D-38). A phone that already
  // has the newest list only gets a short answer.
  app.get('/foods/system', async (c) => {
    const known = readQuery(c, systemFoodsQuerySchema).version;
    const version = await c.var.store.systemFoodsVersion();
    const foods = version === known ? null : await c.var.store.systemFoods();
    return c.json<SystemFoodsResponse>({ version, foods });
  });

  app.get('/foods/recent', async (c) => {
    const { limit } = readQuery(c, recentFoodsQuerySchema);
    return c.json<RecentFoodsResponse>({ recent: await c.var.store.recentFoods(limit) });
  });

  // For the "My foods" tab (P1-D-23).
  app.get('/foods/mine', async (c) =>
    c.json<FoodsResponse>({ foods: await c.var.store.myFoods() }),
  );

  app.get('/foods/:id', async (c) =>
    c.json<FoodResponse>({ food: await findFood(c.var.store, idParam(c, 'id')) }),
  );

  app.post('/foods', async (c) => {
    const body = await readBody(c, customFoodRequestSchema);
    return c.json<FoodResponse>({ food: await save(c.var.store, null, false, asCustom(body)) });
  });

  app.patch('/foods/:id', async (c) => {
    const { id } = await findFood(c.var.store, idParam(c, 'id'));
    const body = await readBody(c, customFoodRequestSchema);
    return c.json<FoodResponse>({ food: await save(c.var.store, id, false, asCustom(body)) });
  });

  // Entries that used the food keep their own copy of it (FR-1.18).
  app.delete('/foods/:id', async (c) => {
    const id = idParam(c, 'id');
    if (id === null || !(await c.var.store.deleteFood(id))) throw foodNotFound();
    return c.json<DoneResponse>({ done: true });
  });

  app.get('/favourites', async (c) =>
    c.json<FoodsResponse>({ foods: await c.var.store.favourites() }),
  );

  app.put('/favourites/:foodId', async (c) => {
    const food = await findFood(c.var.store, idParam(c, 'foodId'));
    await c.var.store.addFavourite(food.id);
    return c.json<DoneResponse>({ done: true });
  });

  app.delete('/favourites/:foodId', async (c) => {
    const id = idParam(c, 'foodId');
    if (id !== null) await c.var.store.removeFavourite(id);
    return c.json<DoneResponse>({ done: true });
  });

  app.post('/admin/foods', async (c) => {
    requireAdmin(c);
    const body = await readBody(c, systemFoodRequestSchema);
    return c.json<FoodResponse>({ food: await save(c.var.store, null, true, body) });
  });

  app.patch('/admin/foods/:id', async (c) => {
    requireAdmin(c);
    const { id } = await findFood(c.var.store, idParam(c, 'id'));
    const body = await readBody(c, systemFoodRequestSchema);
    return c.json<FoodResponse>({ food: await save(c.var.store, id, true, body) });
  });
}
