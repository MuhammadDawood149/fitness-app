// The food diary: a day, and the entries in it (FR-1.11 to FR-1.14, FR-1.22 to FR-1.30).
import type { Context } from 'hono';
import {
  addDays,
  copyMealRequestSchema,
  entryPatchRequestSchema,
  gramsOf,
  isoDateSchema,
  MAX_ENTRY_GRAMS,
  meals,
  newEntryRequestSchema,
  nutrientsFor,
  sumNutrients,
  type Amount,
  type DayResponse,
  type DoneResponse,
  type EntriesResponse,
  type Entry,
  type EntryResponse,
  type Food,
} from '@easyfit/shared';
import type { App, Env } from '../env.ts';
import { ApiFailure } from '../errors.ts';
import { idParam, readBody } from '../validate.ts';
import { findFood } from './foods.ts';

/** How long a deleted entry can be restored, and when it is removed for good (P1-D-2). */
const RESTORE_MS = 10 * 60 * 1000;
const PURGE_MS = 24 * 60 * 60 * 1000;

const entryNotFound = () => new ApiFailure(404, 'ENTRY_NOT_FOUND', 'This entry does not exist.');

/** The date in the path, or 400. */
function dateParam(c: Context<Env>): string {
  const result = isoDateSchema.safeParse(c.req.param('date'));
  if (!result.success) {
    throw new ApiFailure(400, 'VALIDATION', 'date: Must be a real date as YYYY-MM-DD', {
      field: 'date',
    });
  }
  return result.data;
}

/** FR-1.30: tomorrow is the last day that can be logged (P1-D-11). */
function checkNotTooFar(date: string, today: string) {
  if (date > addDays(today, 1)) {
    throw new ApiFailure(422, 'DATE_TOO_FAR', "You can't log food for a day after tomorrow.", {
      field: 'date',
    });
  }
}

/** The serving, quantity and weight parts of an entry, for the amount the user chose. */
function resolveAmount(amount: Amount, servings: Food['servings']) {
  if ('grams' in amount) {
    return { servingId: null, servingName: null, quantity: null, grams: amount.grams };
  }
  const serving = servings.find((s) => s.id === amount.servingId);
  if (!serving) {
    throw new ApiFailure(400, 'VALIDATION', 'amount.servingId: This food has no such serving.', {
      field: 'amount.servingId',
    });
  }
  const grams = gramsOf(serving.grams, amount.quantity);
  if (grams > MAX_ENTRY_GRAMS) {
    throw new ApiFailure(400, 'VALIDATION', 'amount.quantity: One entry can weigh at most 5 kg.', {
      field: 'amount.quantity',
    });
  }
  return { servingId: serving.id, servingName: serving.name, quantity: amount.quantity, grams };
}

export function entryRoutes(app: App) {
  /** One of the user's entries that isn't deleted, or 404. */
  async function findEntry(c: Context<Env>): Promise<Entry> {
    const id = idParam(c, 'id');
    const saved = id === null ? null : await c.var.store.getEntry(id);
    if (!saved || saved.deletedAt !== null) throw entryNotFound();
    return saved.entry;
  }

  // GET /days/:date – the day view (FR-1.23 to FR-1.25).
  app.get('/days/:date', async (c) => {
    const date = dateParam(c);
    const { store } = c.var;
    const [entries, target] = await Promise.all([
      store.entriesOn(date),
      // A day before the first target shows that first target (P1-D-10).
      store.currentTarget(date).then((row) => row ?? store.firstTarget()),
    ]);

    return c.json<DayResponse>({
      date,
      target: target && {
        kcal: target.kcal,
        proteinG: target.proteinG,
        carbsG: target.carbsG,
        fatG: target.fatG,
      },
      totals: sumNutrients(entries),
      meals: meals.map((meal) => {
        const ofMeal = entries.filter((entry) => entry.meal === meal);
        return { meal, totals: sumNutrients(ofMeal), entries: ofMeal };
      }),
    });
  });

  // POST /entries – log a food. The nutrients come from the food, never from the request (T-13).
  app.post('/entries', async (c) => {
    const body = await readBody(c, newEntryRequestSchema);
    checkNotTooFar(body.date, body.today);

    // Sent before (the answer got lost, or the offline queue tried again): nothing to do.
    const existing = await c.var.store.getEntry(body.id);
    if (existing) return c.json<EntryResponse>({ entry: existing.entry });

    const food = await findFood(c.var.store, body.foodId);
    const amount = resolveAmount(body.amount, food.servings);
    const entry: Entry = {
      id: body.id,
      date: body.date,
      meal: body.meal,
      foodId: food.id,
      foodName: food.name,
      ...amount,
      per100g: food.per100g,
      ...nutrientsFor(food.per100g, amount.grams),
    };
    await c.var.store.insertEntries([entry]);
    return c.json<EntryResponse>({ entry });
  });

  // PATCH /entries/:id – change the amount or the meal (FR-1.27). Uses the entry's own copy of the
  // nutrients, so an old day never takes over newer numbers of the food (FR-1.14, P1-D-1).
  app.patch('/entries/:id', async (c) => {
    const body = await readBody(c, entryPatchRequestSchema);
    const entry = await findEntry(c);
    if (body.meal) entry.meal = body.meal;
    if (body.amount) {
      const food = entry.foodId === null ? null : await c.var.store.getFood(entry.foodId);
      const amount = resolveAmount(body.amount, food?.servings ?? []);
      Object.assign(entry, amount, nutrientsFor(entry.per100g, amount.grams));
    }
    await c.var.store.updateEntry(entry);
    return c.json<EntryResponse>({ entry });
  });

  // DELETE /entries/:id – hides it, so it can be restored (FR-1.28).
  app.delete('/entries/:id', async (c) => {
    const entry = await findEntry(c);
    const now = c.var.deps.now().getTime();
    await c.var.store.setEntryDeleted(entry.id, new Date(now).toISOString());
    await c.var.store.purgeDeletedEntries(new Date(now - PURGE_MS).toISOString());
    return c.json<DoneResponse>({ done: true });
  });

  // POST /entries/:id/restore – the Undo button (FR-1.28).
  app.post('/entries/:id/restore', async (c) => {
    const id = idParam(c, 'id');
    const saved = id === null ? null : await c.var.store.getEntry(id);
    if (!saved) throw entryNotFound();
    if (saved.deletedAt !== null) {
      const age = c.var.deps.now().getTime() - Date.parse(saved.deletedAt);
      if (age > RESTORE_MS) throw entryNotFound();
      await c.var.store.setEntryDeleted(saved.entry.id, null);
    }
    return c.json<EntryResponse>({ entry: saved.entry });
  });

  // POST /days/:date/copy-meal – copies a meal from another day (FR-1.22, P1-D-13).
  app.post('/days/:date/copy-meal', async (c) => {
    const date = dateParam(c);
    const body = await readBody(c, copyMealRequestSchema);
    checkNotTooFar(date, body.today);

    const copies = (await c.var.store.entriesOn(body.fromDate))
      .filter((entry) => entry.meal === body.meal)
      .map((entry) => ({ ...entry, id: crypto.randomUUID(), date }));
    if (copies.length > 0) await c.var.store.insertEntries(copies);
    return c.json<EntriesResponse>({ entries: copies });
  });
}
