// The real FoodStore. Like supabase-store.ts, it always acts as the signed-in user, so RLS
// decides which rows are reachable (NFR-1.6).
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Entry, Food, Meal, SystemFood } from '@easyfit/shared';
import { check } from '../check.ts';
import type { FoodStore } from './food-store.ts';

interface FoodDb {
  id: string;
  owner_id: string | null;
  name: string;
  name_ur: string | null;
  kcal_100g: number;
  protein_100g: number;
  carbs_100g: number;
  fat_100g: number;
  fibre_100g: number | null;
  sugar_100g: number | null;
  sodium_mg_100g: number | null;
  source: string;
  is_estimate: boolean;
  food_servings: { id: string; name: string; grams: number; is_default: boolean }[];
}

const FOOD_COLUMNS =
  'id, owner_id, name, name_ur, kcal_100g, protein_100g, carbs_100g, fat_100g, fibre_100g, sugar_100g, ' +
  'sodium_mg_100g, source, is_estimate, ' +
  'food_servings!food_servings_food_id_fkey(id, name, grams, is_default)';

function foodFromDb(row: FoodDb): Food {
  return {
    id: row.id,
    name: row.name,
    nameUr: row.name_ur,
    isCustom: row.owner_id !== null,
    isEstimate: row.is_estimate,
    source: row.source,
    per100g: {
      kcal: row.kcal_100g,
      proteinG: row.protein_100g,
      carbsG: row.carbs_100g,
      fatG: row.fat_100g,
    },
    fibreG: row.fibre_100g,
    sugarG: row.sugar_100g,
    sodiumMg: row.sodium_mg_100g,
    // The default serving first, then from small to large.
    servings: row.food_servings
      .map((s) => ({ id: s.id, name: s.name, grams: s.grams, isDefault: s.is_default }))
      .sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || a.grams - b.grams),
  };
}

interface EntryDb {
  id: string;
  food_id: string | null;
  log_date: string;
  meal: Meal;
  serving_id: string | null;
  serving_name: string | null;
  quantity: number | null;
  grams: number;
  food_name: string;
  kcal_100g: number;
  protein_100g: number;
  carbs_100g: number;
  fat_100g: number;
  kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
}

const ENTRY_COLUMNS =
  'id, food_id, log_date, meal, serving_id, serving_name, quantity, grams, food_name, ' +
  'kcal_100g, protein_100g, carbs_100g, fat_100g, kcal, protein_g, carbs_g, fat_g';

function entryFromDb(row: EntryDb): Entry {
  return {
    id: row.id,
    date: row.log_date,
    meal: row.meal,
    foodId: row.food_id,
    foodName: row.food_name,
    servingId: row.serving_id,
    servingName: row.serving_name,
    quantity: row.quantity,
    grams: row.grams,
    per100g: {
      kcal: row.kcal_100g,
      proteinG: row.protein_100g,
      carbsG: row.carbs_100g,
      fatG: row.fat_100g,
    },
    kcal: row.kcal,
    proteinG: row.protein_g,
    carbsG: row.carbs_g,
    fatG: row.fat_g,
  };
}

function entryToDb(entry: Entry): EntryDb {
  return {
    id: entry.id,
    food_id: entry.foodId,
    log_date: entry.date,
    meal: entry.meal,
    serving_id: entry.servingId,
    serving_name: entry.servingName,
    quantity: entry.quantity,
    grams: entry.grams,
    food_name: entry.foodName,
    kcal_100g: entry.per100g.kcal,
    protein_100g: entry.per100g.proteinG,
    carbs_100g: entry.per100g.carbsG,
    fat_100g: entry.per100g.fatG,
    kcal: entry.kcal,
    protein_g: entry.proteinG,
    carbs_g: entry.carbsG,
    fat_g: entry.fatG,
  };
}

export function supabaseFoodStore(db: SupabaseClient, userId: string): FoodStore {
  /** Loads these foods and returns them in the order of `ids`; unknown ids are left out. */
  async function foodsByIds(ids: string[]): Promise<Food[]> {
    if (ids.length === 0) return [];
    const rows = check(
      await db.from('foods').select(FOOD_COLUMNS).in('id', ids).eq('is_hidden', false),
    ) as unknown as FoodDb[];
    const byId = new Map(rows.map((row) => [row.id, foodFromDb(row)]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  }

  return {
    async searchFoods(query, limit) {
      const matches = check(await db.rpc('search_foods', { p_query: query, p_limit: limit })) as {
        food_id: string;
      }[];
      return foodsByIds(matches.map((match) => match.food_id));
    },

    async systemFoodsVersion() {
      // The newest change finds edits; the number of foods finds hidden and removed ones.
      const result = await db
        .from('foods')
        .select('updated_at', { count: 'exact' })
        .is('owner_id', null)
        .eq('is_hidden', false)
        .order('updated_at', { ascending: false })
        .limit(1);
      const [newest] = check(result) as { updated_at: string }[];
      return `${result.count ?? 0}-${newest?.updated_at ?? ''}`;
    },

    async systemFoods() {
      const result = await db
        .from('foods')
        .select(`${FOOD_COLUMNS}, aliases`, { count: 'exact' })
        .is('owner_id', null)
        .eq('is_hidden', false)
        .order('name');
      const rows = check(result) as unknown as (FoodDb & { aliases: string[] })[];
      // Supabase sends at most 1,000 rows at once. Better an error than a list with holes.
      if (rows.length !== result.count)
        throw new Error('The food list is too long to send at once');
      return rows.map((row): SystemFood => ({ ...foodFromDb(row), aliases: row.aliases }));
    },

    async recentFoods(limit) {
      const rows = check(await db.rpc('recent_foods', { p_limit: limit })) as {
        food_id: string;
        serving_id: string | null;
        quantity: number | null;
        grams: number;
      }[];
      const foods = new Map(
        (await foodsByIds(rows.map((row) => row.food_id))).map((food) => [food.id, food]),
      );
      return rows.flatMap((row) => {
        const food = foods.get(row.food_id);
        if (!food) return [];
        return [{ food, servingId: row.serving_id, quantity: row.quantity, grams: row.grams }];
      });
    },

    async myFoods() {
      const rows = check(
        await db.from('foods').select(FOOD_COLUMNS).eq('owner_id', userId).order('name'),
      ) as unknown as FoodDb[];
      return rows.map(foodFromDb);
    },

    async getFood(id) {
      const row = check(
        await db.from('foods').select(FOOD_COLUMNS).eq('id', id).maybeSingle(),
      ) as unknown as FoodDb | null;
      return row ? foodFromDb(row) : null;
    },

    async saveFood(id, isSystem, food) {
      return check(
        await db.rpc('save_food', {
          p_id: id,
          p_is_system: isSystem,
          p_food: {
            name: food.name,
            aliases: food.aliases,
            kcal_100g: food.per100g.kcal,
            protein_100g: food.per100g.proteinG,
            carbs_100g: food.per100g.carbsG,
            fat_100g: food.per100g.fatG,
            fibre_100g: food.fibreG,
            sugar_100g: food.sugarG,
            sodium_mg_100g: food.sodiumMg,
            source: food.source,
            is_estimate: food.isEstimate,
            is_hidden: food.isHidden,
          },
          p_servings: food.servings.map((serving) => ({
            id: serving.id ?? null,
            name: serving.name,
            grams: serving.grams,
            is_default: serving.isDefault,
          })),
        }),
      ) as string | null;
    },

    async deleteFood(id) {
      const rows = check(
        await db.from('foods').delete().eq('id', id).eq('owner_id', userId).select('id'),
      ) as unknown[];
      return rows.length > 0;
    },

    async favourites() {
      const rows = check(
        await db
          .from('favourite_foods')
          .select('food_id')
          .eq('user_id', userId)
          .order('created_at', { ascending: false }),
      ) as { food_id: string }[];
      return foodsByIds(rows.map((row) => row.food_id));
    },

    async addFavourite(foodId) {
      check(
        await db
          .from('favourite_foods')
          .upsert(
            { user_id: userId, food_id: foodId },
            { onConflict: 'user_id,food_id', ignoreDuplicates: true },
          ),
      );
    },

    async removeFavourite(foodId) {
      check(await db.from('favourite_foods').delete().eq('user_id', userId).eq('food_id', foodId));
    },

    async entriesOn(date) {
      const rows = check(
        await db
          .from('log_entries')
          .select(ENTRY_COLUMNS)
          .eq('user_id', userId)
          .eq('log_date', date)
          .is('deleted_at', null)
          .order('created_at')
          .order('food_name'), // a copied meal's entries share one created_at
      ) as unknown as EntryDb[];
      return rows.map(entryFromDb);
    },

    async getEntry(id) {
      const row = check(
        await db
          .from('log_entries')
          .select(`${ENTRY_COLUMNS}, deleted_at`)
          .eq('user_id', userId)
          .eq('id', id)
          .maybeSingle(),
      ) as unknown as (EntryDb & { deleted_at: string | null }) | null;
      return row ? { entry: entryFromDb(row), deletedAt: row.deleted_at } : null;
    },

    async insertEntries(entries) {
      check(
        await db.from('log_entries').upsert(
          entries.map((entry) => ({ user_id: userId, ...entryToDb(entry) })),
          { onConflict: 'id', ignoreDuplicates: true },
        ),
      );
    },

    async updateEntry(entry) {
      check(
        await db
          .from('log_entries')
          .update(entryToDb(entry))
          .eq('user_id', userId)
          .eq('id', entry.id),
      );
    },

    async setEntryDeleted(id, deletedAt) {
      check(
        await db
          .from('log_entries')
          .update({ deleted_at: deletedAt })
          .eq('user_id', userId)
          .eq('id', id),
      );
    },

    async purgeDeletedEntries(before) {
      check(await db.from('log_entries').delete().eq('user_id', userId).lt('deleted_at', before));
    },
  };
}
