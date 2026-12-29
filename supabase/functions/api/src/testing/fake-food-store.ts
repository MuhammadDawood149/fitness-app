// The food part of the in-memory stand-in for Supabase. Search here is a plain "contains";
// the real fuzzy search is tested in the database (supabase/tests/database/05_food.test.sql).
import type { Entry, Food, SystemFoodRequest } from '@easyfit/shared';
import type { AuthUser } from '../deps.ts';
import type { FoodStore, SavedEntry } from '../food/food-store.ts';

export interface FoodData {
  /** Oldest first. */
  entries: SavedEntry[];
  favourites: string[];
}

interface FakeFood {
  food: Food;
  ownerId: string | null;
  isHidden: boolean;
  aliases: string[];
}

const copy = <T>(value: T): T => structuredClone(value);

/** All users share one list of foods, like the real table; the store checks who may see what. */
export class FakeFoods {
  readonly all = new Map<string, FakeFood>();
  /** Goes up with every change. */
  version = 0;

  save(id: string, ownerId: string | null, request: SystemFoodRequest): void {
    this.version += 1;
    const { name, aliases, per100g, servings, isHidden, isEstimate, source } = copy(request);
    const { fibreG, sugarG, sodiumMg } = request;
    this.all.set(id, {
      ownerId,
      isHidden,
      aliases,
      food: {
        id,
        name,
        isCustom: ownerId !== null,
        isEstimate,
        source,
        per100g,
        fibreG,
        sugarG,
        sodiumMg,
        servings: servings.map((serving) => ({
          ...serving,
          id: serving.id ?? crypto.randomUUID(),
        })),
      },
    });
  }
}

export function fakeFoodStore(data: FoodData, user: AuthUser, foods: FakeFoods): FoodStore {
  const visible = (id: string) => {
    const row = foods.all.get(id);
    return row && (row.ownerId === null || row.ownerId === user.id) ? row : null;
  };
  const listed = (ids: string[]) =>
    ids.flatMap((id) => {
      const row = visible(id);
      return row && !row.isHidden ? [copy(row.food)] : [];
    });
  const byId = (id: string) => data.entries.find((saved) => saved.entry.id === id);

  return {
    searchFoods: async (query, limit) =>
      listed([...foods.all.keys()])
        .filter((food) => food.name.toLowerCase().includes(query.toLowerCase()))
        .sort((a, b) => Number(b.isCustom) - Number(a.isCustom))
        .slice(0, limit),
    systemFoodsVersion: async () => `v${foods.version}`,
    systemFoods: async () =>
      [...foods.all.values()]
        .filter((row) => row.ownerId === null && !row.isHidden)
        .map((row) => copy({ ...row.food, aliases: row.aliases })),
    recentFoods: async (limit) => {
      const latest = new Map<string, Entry>();
      for (const { entry, deletedAt } of [...data.entries].reverse()) {
        if (entry.foodId && deletedAt === null && !latest.has(entry.foodId))
          latest.set(entry.foodId, entry);
      }
      return [...latest.values()].slice(0, limit).flatMap((entry) => {
        const [food] = listed([entry.foodId ?? '']);
        const { servingId, quantity, grams } = entry;
        return food ? [{ food, servingId, quantity, grams }] : [];
      });
    },
    myFoods: async () => listed([...foods.all.keys()]).filter((food) => food.isCustom),
    getFood: async (id) => copy(visible(id)?.food ?? null),
    saveFood: async (id, isSystem, food) => {
      if (isSystem && !user.isAdmin) throw new Error('row-level security');
      const ownerId = isSystem ? null : user.id;
      if (id !== null && foods.all.get(id)?.ownerId !== ownerId) return null;
      const savedId = id ?? crypto.randomUUID();
      foods.save(savedId, ownerId, food);
      return savedId;
    },
    deleteFood: async (id) => {
      if (foods.all.get(id)?.ownerId !== user.id) return false;
      foods.all.delete(id);
      for (const { entry } of data.entries) if (entry.foodId === id) entry.foodId = null;
      return true;
    },
    favourites: async () => listed([...data.favourites].reverse()),
    addFavourite: async (foodId) => {
      if (!data.favourites.includes(foodId)) data.favourites.push(foodId);
    },
    removeFavourite: async (foodId) => {
      data.favourites = data.favourites.filter((id) => id !== foodId);
    },
    entriesOn: async (date) =>
      data.entries
        .filter((saved) => saved.deletedAt === null && saved.entry.date === date)
        .map((saved) => copy(saved.entry)),
    getEntry: async (id) => copy(byId(id) ?? null),
    insertEntries: async (entries) => {
      for (const entry of entries) {
        if (!byId(entry.id)) data.entries.push({ entry: copy(entry), deletedAt: null });
      }
    },
    updateEntry: async (entry) => {
      const saved = byId(entry.id);
      if (saved) saved.entry = copy(entry);
    },
    setEntryDeleted: async (id, deletedAt) => {
      const saved = byId(id);
      if (saved) saved.deletedAt = deletedAt;
    },
    purgeDeletedEntries: async (before) => {
      data.entries = data.entries.filter((s) => s.deletedAt === null || s.deletedAt >= before);
    },
  };
}
