// Food logging: what the Phase 1 routes accept and send back (Phase 1 SRS section 5).
import { z } from 'zod';
import { DEFAULT_WATER_GOAL, waterSchema } from './progress.ts';
import { isoDateSchema } from './dates.ts';
import { MAX_ENTRY_GRAMS } from './nutrition.ts';
import { todaySchema } from './requests.ts';

export const mealSchema = z.enum(['breakfast', 'lunch', 'dinner', 'snacks']);
export type Meal = z.infer<typeof mealSchema>;
export const meals = mealSchema.options;

// ---- Requests ----------------------------------------------------------------------------

/** 0.25 to 20 in steps of 0.25 (FR-1.12). Quarters are exact in floating point. */
export const quantitySchema = z.number().min(0.25).max(20).multipleOf(0.25);
export const gramsSchema = z.number().min(0.01).max(MAX_ENTRY_GRAMS);

/** Either a serving and how many of them, or grams (FR-1.12). */
export const amountSchema = z.union([
  z.strictObject({ servingId: z.uuid(), quantity: quantitySchema }),
  z.strictObject({ grams: gramsSchema }),
]);
export type Amount = z.infer<typeof amountSchema>;

/** ?limit= in a query string. */
const limitSchema = z.coerce.number().int().min(1).max(50).default(20);

/** GET /foods/search?q=&limit= (FR-1.7: 2 or more characters) */
export const foodSearchQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
  limit: limitSchema,
});

/** GET /foods/recent?limit= */
export const recentFoodsQuerySchema = z.object({ limit: limitSchema });

/** GET /foods/system?version= : the version of the list the phone already has, if any. */
export const systemFoodsQuerySchema = z.object({ version: z.string().max(100).optional() });

const per100gSchema = z.object({
  kcal: z.number().min(0).max(900),
  proteinG: z.number().min(0).max(100),
  carbsG: z.number().min(0).max(100),
  fatG: z.number().min(0).max(100),
});

/** One serving in a request. `id` is only sent for a serving the food already has. */
const servingInputSchema = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(1).max(60),
  grams: gramsSchema,
  isDefault: z.boolean(),
});

/**
 * POST /foods and PATCH /foods/:id: a custom food (FR-1.16). PATCH sends the whole food again;
 * servings that are left out are removed.
 */
export const customFoodRequestSchema = z.object({
  name: z.string().trim().min(1).max(100),
  per100g: per100gSchema,
  servings: z
    .array(servingInputSchema)
    .min(1)
    .max(20)
    .refine((servings) => servings.filter((serving) => serving.isDefault).length === 1, {
      message: 'Exactly one serving must be the default',
    }),
});
export type CustomFoodRequest = z.infer<typeof customFoodRequestSchema>;

/** POST /admin/foods and PATCH /admin/foods/:id: a system food (FR-1.6). */
export const systemFoodRequestSchema = customFoodRequestSchema.extend({
  aliases: z.array(z.string().trim().min(1).max(100)).max(30).default([]),
  fibreG: z.number().min(0).max(100).nullable().default(null),
  sugarG: z.number().min(0).max(100).nullable().default(null),
  sodiumMg: z.number().min(0).max(100_000).nullable().default(null),
  source: z.string().trim().min(1).max(200),
  isEstimate: z.boolean(),
  isHidden: z.boolean().default(false),
});
export type SystemFoodRequest = z.infer<typeof systemFoodRequestSchema>;

/**
 * POST /entries: log a food. The phone makes the id, so sending it twice is safe (P1-D-12).
 * Nutrients are not accepted: the backend works them out (T-13).
 */
export const newEntryRequestSchema = z.object({
  today: todaySchema,
  id: z.uuid(),
  date: isoDateSchema,
  meal: mealSchema,
  foodId: z.uuid(),
  amount: amountSchema,
});
export type NewEntryRequest = z.infer<typeof newEntryRequestSchema>;

/** PATCH /entries/:id: change the amount, the meal or both (FR-1.27). */
export const entryPatchRequestSchema = z
  .object({ meal: mealSchema.optional(), amount: amountSchema.optional() })
  .refine((body) => body.meal !== undefined || body.amount !== undefined, {
    message: 'Send a meal or an amount to change',
  });
export type EntryPatchRequest = z.infer<typeof entryPatchRequestSchema>;

/** POST /days/:date/copy-meal: copies that meal from another date to :date (FR-1.22). */
export const copyMealRequestSchema = z.object({
  today: todaySchema,
  fromDate: isoDateSchema,
  meal: mealSchema,
});
export type CopyMealRequest = z.infer<typeof copyMealRequestSchema>;

// ---- Responses ---------------------------------------------------------------------------

export const servingSchema = z.object({
  id: z.string(),
  name: z.string(),
  grams: z.number(),
  isDefault: z.boolean(),
});
export type Serving = z.infer<typeof servingSchema>;

export const foodSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** The name in Urdu script (FR-7.8). Foods saved on a phone by an older app have none. */
  nameUr: z.string().nullish(),
  /** True for the user's own food (FR-1.9). */
  isCustom: z.boolean(),
  /** Shows the "estimated" tag (FR-1.4). */
  isEstimate: z.boolean(),
  source: z.string(),
  per100g: z.object({
    kcal: z.number(),
    proteinG: z.number(),
    carbsG: z.number(),
    fatG: z.number(),
  }),
  fibreG: z.number().nullable(),
  sugarG: z.number().nullable(),
  sodiumMg: z.number().nullable(),
  servings: z.array(servingSchema),
});
export type Food = z.infer<typeof foodSchema>;

/** GET /foods/search and GET /favourites */
export const foodsResponseSchema = z.object({ foods: z.array(foodSchema) });
export type FoodsResponse = z.infer<typeof foodsResponseSchema>;

/** GET /foods/system: every system food, for searching on the phone (P1-D-38). */
export const systemFoodsResponseSchema = z.object({
  /** Changes whenever a system food is added, changed, hidden or removed. */
  version: z.string(),
  /** Empty (null) when the phone already has this version. */
  foods: z.array(foodSchema.extend({ aliases: z.array(z.string()) })).nullable(),
});
export type SystemFoodsResponse = z.infer<typeof systemFoodsResponseSchema>;
export type SystemFood = NonNullable<SystemFoodsResponse['foods']>[number];

/** GET /foods/:id, POST /foods, PATCH /foods/:id */
export const foodResponseSchema = z.object({ food: foodSchema });
export type FoodResponse = z.infer<typeof foodResponseSchema>;

/** GET /foods/recent: each food with the amount used last time (FR-1.20). */
export const recentFoodsResponseSchema = z.object({
  recent: z.array(
    z.object({
      food: foodSchema,
      /** Empty when grams were typed, or when that serving no longer exists. */
      servingId: z.string().nullable(),
      quantity: z.number().nullable(),
      grams: z.number(),
    }),
  ),
});
export type RecentFoodsResponse = z.infer<typeof recentFoodsResponseSchema>;

const nutrientsSchema = z.object({
  kcal: z.int(),
  proteinG: z.number(),
  carbsG: z.number(),
  fatG: z.number(),
});

export const entrySchema = nutrientsSchema.extend({
  id: z.string(),
  date: z.string(),
  meal: mealSchema,
  /** Empty after the food was deleted; the entry itself stays (FR-1.18). */
  foodId: z.string().nullable(),
  foodName: z.string(),
  servingId: z.string().nullable(),
  /** Empty (like quantity) when grams were typed. */
  servingName: z.string().nullable(),
  quantity: z.number().nullable(),
  grams: z.number(),
  /** The food's values when it was logged (P1-D-1), for the live numbers while editing. */
  per100g: foodSchema.shape.per100g,
});
export type Entry = z.infer<typeof entrySchema>;

/** POST /entries, PATCH /entries/:id, POST /entries/:id/restore */
export const entryResponseSchema = z.object({ entry: entrySchema });
export type EntryResponse = z.infer<typeof entryResponseSchema>;

/** POST /days/:date/copy-meal */
export const entriesResponseSchema = z.object({ entries: z.array(entrySchema) });
export type EntriesResponse = z.infer<typeof entriesResponseSchema>;

/** GET /days/:date (FR-1.23 to FR-1.25) */
export const dayResponseSchema = z.object({
  date: z.string(),
  /** The target that applied on that day; empty only before onboarding is finished. */
  target: z.object({ kcal: z.int(), proteinG: z.int(), carbsG: z.int(), fatG: z.int() }).nullable(),
  totals: nutrientsSchema,
  /** Always all four meals, in order, also when empty. */
  meals: z.array(
    z.object({ meal: mealSchema, totals: nutrientsSchema, entries: z.array(entrySchema) }),
  ),
  /** Whether that day's check-in is done (FR-3.13). */
  checkedIn: z.boolean().default(false), // the default is for copies saved by an older app
  /** Before the first glass of a day: 0, with the goal the user chose last (P3-D-6). */
  water: waterSchema.default({ glasses: 0, goalGlasses: DEFAULT_WATER_GOAL }),
});
export type DayResponse = z.infer<typeof dayResponseSchema>;

/** DELETE /foods/:id, DELETE /entries/:id, PUT and DELETE /favourites/:foodId */
export const doneResponseSchema = z.object({ done: z.literal(true) });
export type DoneResponse = z.infer<typeof doneResponseSchema>;
