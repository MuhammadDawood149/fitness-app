// What the food diary and the gym keep in the phone's encrypted database (NFR-1.4, NFR-1.5):
// - saved: copies of answers from the backend (days, food lists, the plan and the exercises). Losing them is harmless.
// - waiting: foods logged without internet that still have to be sent. These must not get lost.
// - workouts: the workout that is going on, and finished ones that still have to be sent. Neither
//   must these (NFR-2.3).
// - changes: weights, check-ins, measurements and water that still have to be sent (NFR-3.3).
import { z } from 'zod';
import {
  addDays,
  checkInsResponseSchema,
  dayResponseSchema,
  exercisesResponseSchema,
  foodSchema,
  foodsResponseSchema,
  measurementsResponseSchema,
  newEntryRequestSchema,
  planResponseSchema,
  progressResponseSchema,
  recentFoodsResponseSchema,
  streaksResponseSchema,
  systemFoodsResponseSchema,
  weightsResponseSchema,
  workoutsResponseSchema,
} from '@easyfit/shared';
import { EXERCISES, PLAN, PROGRESS, WEEK } from '@/gym/keys';
import { keptWorkoutSchema, type KeptWorkout } from '@/gym/workout';
import { phoneDb } from '@/lib/phone-db';
import { changeSchema, type Change } from '@/progress/change';
import { CHECK_INS, MEASUREMENTS, STREAKS, WEIGHTS } from '@/progress/keys';
import { FAVOURITES, MINE, RECENT, SYSTEM, dayKey } from './keys';

/** Today and the 7 days before it stay readable without internet (NFR-1.4). */
export const DAYS_BACK = 7;

const waitingSchema = z.object({
  body: newEntryRequestSchema,
  /** The food as it was, to show the entry before the backend has it. */
  food: foodSchema,
  /** The backend said no; sending it again won't help. */
  refused: z.boolean(),
});
export type WaitingEntry = z.infer<typeof waitingSchema>;

/** The list of system foods, and when the backend last said that it is the newest one. */
const systemListSchema = z.object({
  version: z.string(),
  foods: systemFoodsResponseSchema.shape.foods.unwrap(),
  checkedAt: z.number(),
});
export type SystemList = z.infer<typeof systemListSchema>;

/** The active plan (null: none) and the exercise library, and when the backend sent them. */
const savedPlanSchema = planResponseSchema.extend({ checkedAt: z.number() });
export type SavedPlan = z.infer<typeof savedPlanSchema>;
const exerciseListSchema = exercisesResponseSchema.extend({ checkedAt: z.number() });
export type ExerciseList = z.infer<typeof exerciseListSchema>;
/** The numbers from earlier workouts, and the workouts of this week. */
const savedProgressSchema = progressResponseSchema.extend({ checkedAt: z.number() });
export type SavedProgress = z.infer<typeof savedProgressSchema>;
const savedWeekSchema = workoutsResponseSchema.extend({
  monday: z.string(),
  checkedAt: z.number(),
});
export type SavedWeek = z.infer<typeof savedWeekSchema>;

const LISTS = [
  { name: 'recent', key: RECENT, schema: recentFoodsResponseSchema },
  { name: 'favourites', key: FAVOURITES, schema: foodsResponseSchema },
  { name: 'mine', key: MINE, schema: foodsResponseSchema },
  { name: 'system', key: SYSTEM, schema: systemListSchema },
  { name: 'plan', key: PLAN, schema: savedPlanSchema },
  { name: 'exercises', key: EXERCISES, schema: exerciseListSchema },
  { name: 'progress', key: PROGRESS, schema: savedProgressSchema },
  { name: 'week', key: WEEK, schema: savedWeekSchema },
  { name: 'weights', key: WEIGHTS, schema: weightsResponseSchema },
  { name: 'checkIns', key: CHECK_INS, schema: checkInsResponseSchema },
  { name: 'measurements', key: MEASUREMENTS, schema: measurementsResponseSchema },
  { name: 'streaks', key: STREAKS, schema: streaksResponseSchema },
];

/** The name an answer is saved under, or null if it isn't kept on the phone. */
export function savedName(queryKey: readonly unknown[], today: string): string | null {
  if (queryKey[0] === 'day') {
    const date = String(queryKey[1]);
    return date >= addDays(today, -DAYS_BACK) ? `day:${date}` : null;
  }
  return LISTS.find(({ key }) => key.join() === queryKey.join())?.name ?? null;
}

function parse<T>(schema: z.ZodType<T>, text: string): T | null {
  try {
    return schema.parse(JSON.parse(text));
  } catch {
    return null; // damaged, or saved by an older version of the app
  }
}

// Reading, saving and deleting happen one after another, in the order they were asked for.
let line: Promise<unknown> = Promise.resolve();
function inOrder<T>(job: () => Promise<T>): Promise<T> {
  const result = line.then(job);
  line = result.catch(() => undefined);
  return result;
}

/** Every saved answer of this user, with its place in the cache. Old days are deleted. */
export function readSaved(userId: string, today: string) {
  return inOrder(async () => {
    const db = await phoneDb();
    if (!db) return [];
    await db.runAsync(
      "DELETE FROM saved WHERE key LIKE 'day:%' AND key < ?",
      `day:${addDays(today, -DAYS_BACK)}`,
    );
    const rows = await db.getAllAsync<{ key: string; value: string }>(
      'SELECT key, value FROM saved WHERE user_id = ?',
      userId,
    );
    return rows.flatMap(({ key, value }) => {
      const list = LISTS.find(({ name }) => name === key);
      const data = parse<unknown>(list?.schema ?? dayResponseSchema, value);
      return data === null ? [] : [{ queryKey: list?.key ?? dayKey(key.slice(4)), data }];
    });
  }).catch(() => []);
}

export function save(userId: string, name: string, data: unknown): Promise<void> {
  return inOrder(async () => {
    const db = await phoneDb();
    await db?.runAsync(
      'INSERT OR REPLACE INTO saved (user_id, key, value) VALUES (?, ?, ?)',
      userId,
      name,
      JSON.stringify(data),
    );
  }).catch(() => undefined);
}

/** On sign-out. Foods that weren't sent yet stay, and are sent when the same user is back. */
export function forgetSaved(): Promise<void> {
  return inOrder(async () => {
    const db = await phoneDb();
    await db?.runAsync('DELETE FROM saved');
  }).catch(() => undefined);
}

/** After the account was deleted: nothing of this user stays on the phone. */
export function forgetUser(userId: string): Promise<void> {
  return inOrder(async () => {
    const db = await phoneDb();
    await db?.runAsync('DELETE FROM saved WHERE user_id = ?', userId);
    await db?.runAsync('DELETE FROM waiting WHERE user_id = ?', userId);
    await db?.runAsync('DELETE FROM workouts WHERE user_id = ?', userId);
    await db?.runAsync('DELETE FROM changes WHERE user_id = ?', userId);
  }).catch(() => undefined);
}

/** The foods that still have to be sent, oldest first, or null if this phone can't keep any. */
export function readWaiting(userId: string): Promise<WaitingEntry[] | null> {
  return inOrder(async () => {
    const db = await phoneDb();
    if (!db) return null;
    const rows = await db.getAllAsync<{ value: string }>(
      'SELECT value FROM waiting WHERE user_id = ? ORDER BY seq',
      userId,
    );
    return rows.flatMap(({ value }) => parse(waitingSchema, value) ?? []);
  }).catch(() => null);
}

/** Adds a food to the waiting list, or changes the one with the same id. Throws if it can't. */
export function putWaiting(userId: string, item: WaitingEntry): Promise<void> {
  return inOrder(async () => {
    const db = await phoneDb();
    if (!db) throw new Error('There is no encrypted database on this phone.');
    await db.runAsync(
      `INSERT INTO waiting (id, user_id, value) VALUES (?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET value = excluded.value`,
      item.body.id,
      userId,
      JSON.stringify(item),
    );
  });
}

export function removeWaiting(id: string): Promise<void> {
  return inOrder(async () => {
    const db = await phoneDb();
    await db?.runAsync('DELETE FROM waiting WHERE id = ?', id);
  });
}

/** The workout that is going on and the ones that still have to be sent. */
export function readWorkouts(userId: string): Promise<KeptWorkout[]> {
  return inOrder(async () => {
    const db = await phoneDb();
    const rows = await db?.getAllAsync<{ value: string }>(
      'SELECT value FROM workouts WHERE user_id = ?',
      userId,
    );
    return (rows ?? []).flatMap(({ value }) => parse(keptWorkoutSchema, value) ?? []);
  }).catch(() => []);
}

/** Adds a workout, or changes the one with the same id. Throws if it can't. */
export function putWorkout(userId: string, id: string, item: KeptWorkout): Promise<void> {
  return inOrder(async () => {
    const db = await phoneDb();
    if (!db) throw new Error('There is no encrypted database on this phone.');
    await db.runAsync(
      'INSERT OR REPLACE INTO workouts (id, user_id, value) VALUES (?, ?, ?)',
      id,
      userId,
      JSON.stringify(item),
    );
  });
}

export function removeWorkout(id: string): Promise<void> {
  return inOrder(async () => {
    const db = await phoneDb();
    await db?.runAsync('DELETE FROM workouts WHERE id = ?', id);
  });
}

/** The weights, check-ins, measurements and water that still have to be sent. */
export function readChanges(userId: string): Promise<Change[]> {
  return inOrder(async () => {
    const db = await phoneDb();
    const rows = await db?.getAllAsync<{ value: string }>(
      'SELECT value FROM changes WHERE user_id = ?',
      userId,
    );
    return (rows ?? []).flatMap(({ value }) => parse(changeSchema, value) ?? []);
  }).catch(() => []);
}

/** Adds a change, or replaces the one with the same id. */
export function putChange(userId: string, id: string, change: Change): Promise<void> {
  return inOrder(async () => {
    const db = await phoneDb();
    await db?.runAsync(
      'INSERT OR REPLACE INTO changes (user_id, id, value) VALUES (?, ?, ?)',
      userId,
      id,
      JSON.stringify(change),
    );
  });
}

export function removeChange(userId: string, id: string): Promise<void> {
  return inOrder(async () => {
    const db = await phoneDb();
    await db?.runAsync('DELETE FROM changes WHERE user_id = ? AND id = ?', userId, id);
  });
}
